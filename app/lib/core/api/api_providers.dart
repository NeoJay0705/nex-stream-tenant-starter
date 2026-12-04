import 'package:api_client/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config.dart';

/// In-memory copy of the session token, read by [AuthTokenInterceptor] on every request.
class SessionTokenHolder {
  String? token;

  /// Called after a request that carried the token got 401 (the token was revoked or expired).
  void Function()? onUnauthorized;
}

final sessionTokenHolderProvider = Provider<SessionTokenHolder>((ref) => SessionTokenHolder());

/// Adds `Authorization: Bearer <token>` and drops the session on 401 (design D6).
class AuthTokenInterceptor extends Interceptor {
  AuthTokenInterceptor(this._holder);

  final SessionTokenHolder _holder;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final token = _holder.token;
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    final sent = err.requestOptions.headers['Authorization'];
    if (err.response?.statusCode == 401 && sent != null && sent == 'Bearer ${_holder.token}') {
      _holder.token = null;
      _holder.onUnauthorized?.call();
    }
    handler.next(err);
  }
}

/// Builds the Dio instance for the API at [baseUrl] (origin only; `/v1` is added here).
Dio buildApiDio(String baseUrl, SessionTokenHolder holder) {
  final origin = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
  final dio = Dio(
    BaseOptions(
      baseUrl: '$origin${ApiClient.basePath}',
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 20),
      headers: {'Accept': 'application/json, application/problem+json'},
    ),
  );
  dio.interceptors.add(AuthTokenInterceptor(holder));
  return dio;
}

final dioProvider = Provider<Dio>((ref) {
  final dio = buildApiDio(ref.watch(apiBaseUrlProvider), ref.watch(sessionTokenHolderProvider));
  ref.onDispose(dio.close);
  return dio;
});

final authApiProvider = Provider<AuthApi>((ref) => AuthApi(ref.watch(dioProvider)));
final meApiProvider = Provider<MeApi>((ref) => MeApi(ref.watch(dioProvider)));
final channelsApiProvider = Provider<ChannelsApi>((ref) => ChannelsApi(ref.watch(dioProvider)));
final creatorApiProvider = Provider<CreatorApi>((ref) => CreatorApi(ref.watch(dioProvider)));
final replaysApiProvider = Provider<ReplaysApi>((ref) => ReplaysApi(ref.watch(dioProvider)));
final chatApiProvider = Provider<ChatApi>((ref) => ChatApi(ref.watch(dioProvider)));
