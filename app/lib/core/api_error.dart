import 'dart:convert';

import 'package:api_client/api_client.dart';
import 'package:dio/dio.dart';

import '../l10n/app_localizations.dart';

/// An API failure: RFC 9457 problem (`code`, `status`, `errors[]`) or a network failure (`status == null`).
class ApiException implements Exception {
  const ApiException({this.status, this.code, this.detail, this.fieldErrors = const []});

  /// HTTP status; null when the server was not reached.
  final int? status;

  /// Machine-readable problem code (an open list).
  final String? code;
  final String? detail;
  final List<FieldError> fieldErrors;

  bool get isNetwork => status == null;
  bool get isUnauthorized => status == 401;

  /// First server message for [field], if any.
  String? fieldMessage(String field) {
    for (final e in fieldErrors) {
      if (e.field == field) return e.message;
    }
    return null;
  }

  factory ApiException.fromDio(DioException e) {
    final response = e.response;
    if (response == null) return const ApiException();
    var data = response.data;
    if (data is String && data.isNotEmpty) {
      try {
        data = jsonDecode(data);
      } on FormatException {
        // not JSON
      }
    }
    if (data is Map<String, dynamic>) {
      try {
        final p = Problem.fromJson(data);
        return ApiException(
          status: response.statusCode,
          code: p.code,
          detail: p.detail,
          fieldErrors: p.errors ?? const [],
        );
      } on Object {
        // not a valid problem document: use the status only
      }
    }
    return ApiException(status: response.statusCode);
  }

  @override
  String toString() => 'ApiException(status: $status, code: $code)';
}

/// Maps an error to a localized message: known `code` first, then the HTTP status, then generic.
String localizeError(AppLocalizations l, Object error) {
  if (error is! ApiException) return l.errorGeneric;
  if (error.isNetwork) return l.errorNetwork;
  final byCode = switch (error.code) {
    'validation_failed' => l.errorCodeValidationFailed,
    'invalid_password' => l.errorCodeInvalidPassword,
    'token_invalid' => l.errorCodeTokenInvalid,
    'unauthenticated' => l.errorCodeUnauthenticated,
    'invalid_credentials' => l.errorCodeInvalidCredentials,
    'email_not_verified' => l.errorCodeEmailNotVerified,
    'suspended' => l.errorCodeSuspended,
    'forbidden' => l.errorCodeForbidden,
    'not_found' => l.errorCodeNotFound,
    'handle_taken' => l.errorCodeHandleTaken,
    'email_taken' => l.errorCodeEmailTaken,
    'channel_preparing' => l.errorCodeChannelPreparing,
    'not_live' => l.errorCodeNotLive,
    'rate_limited' => l.errorCodeRateLimited,
    _ => null,
  };
  if (byCode != null) return byCode;
  return switch (error.status) {
    400 => l.errorStatus400,
    401 => l.errorStatus401,
    403 => l.errorStatus403,
    404 => l.errorStatus404,
    409 => l.errorStatus409,
    429 => l.errorStatus429,
    final int s when s >= 500 => l.errorStatus500,
    _ => l.errorGeneric,
  };
}
