import 'dart:typed_data';

import 'package:api_client/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api/api_providers.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/core/validators.dart';
import 'package:nexlive/l10n/app_localizations_en.dart';
import 'package:nexlive/l10n/app_localizations_zh.dart';
import 'package:nexlive/routing/router.dart';

import 'helpers/test_app.dart';

void main() {
  group('extractToken', () {
    test('keeps a raw token', () => expect(extractToken('  abc123 '), 'abc123'));
    test('reads the token of a mail link', () {
      expect(extractToken('http://localhost:5173/verify-email?token=abc-123_x'), 'abc-123_x');
      expect(extractToken('http://localhost:5173/reset-password?a=1&token=t%2Fk&b=2'), 't/k');
    });
    test('empty stays empty', () => expect(extractToken('   '), isEmpty));
  });

  group('error messages', () {
    final en = AppLocalizationsEn();
    final zh = AppLocalizationsZhTw();

    test('known codes use the code message', () {
      expect(localizeError(en, const ApiException(status: 409, code: 'handle_taken')), en.errorCodeHandleTaken);
      expect(
        localizeError(zh, const ApiException(status: 401, code: 'invalid_credentials')),
        zh.errorCodeInvalidCredentials,
      );
    });

    test('unknown codes fall back to the status message', () {
      expect(localizeError(en, const ApiException(status: 409, code: 'brand_new_code')), en.errorStatus409);
      expect(localizeError(en, const ApiException(status: 503, code: 'x')), en.errorStatus500);
      expect(localizeError(en, const ApiException(status: 429)), en.errorStatus429);
    });

    test('other statuses and non-API errors are generic; no response is a network error', () {
      expect(localizeError(en, const ApiException(status: 418)), en.errorGeneric);
      expect(localizeError(en, StateError('x')), en.errorGeneric);
      expect(localizeError(en, const ApiException()), en.errorNetwork);
    });

    test('a problem+json response becomes an ApiException', () {
      final e = ApiException.fromDio(
        DioException(
          requestOptions: RequestOptions(),
          response: Response<Object>(
            requestOptions: RequestOptions(),
            statusCode: 400,
            data: {
              'type': 'about:blank',
              'title': 'Bad Request',
              'status': 400,
              'detail': 'x',
              'code': 'validation_failed',
              'errors': [
                {'field': 'handle', 'message': 'bad'},
              ],
            },
          ),
        ),
      );
      expect(e.status, 400);
      expect(e.code, 'validation_failed');
      expect(e.fieldMessage('handle'), 'bad');
    });

    test('a non-problem body keeps only the status', () {
      final e = ApiException.fromDio(
        DioException(
          requestOptions: RequestOptions(),
          response: Response<Object>(
            requestOptions: RequestOptions(),
            statusCode: 502,
            data: '<html>bad gateway</html>',
          ),
        ),
      );
      expect(e.status, 502);
      expect(e.code, isNull);
    });
  });

  group('route guards', () {
    test('guests are sent to login for settings and creator', () {
      expect(guardRedirect(null, Uri.parse('/settings')), '/login?next=%2Fsettings');
      expect(guardRedirect(null, Uri.parse('/creator')), '/login?next=%2Fcreator');
      expect(guardRedirect(null, Uri.parse('/')), isNull);
      expect(guardRedirect(null, Uri.parse('/@streamer')), isNull);
    });

    test('unverified users see the verify prompt, verified users the creator area', () {
      expect(guardRedirect(fakeMe(verified: false), Uri.parse('/creator')), '/creator/verify');
      expect(guardRedirect(fakeMe(verified: false), Uri.parse('/creator/verify')), isNull);
      expect(guardRedirect(fakeMe(), Uri.parse('/creator')), isNull);
      expect(guardRedirect(fakeMe(), Uri.parse('/creator/verify')), '/creator');
      expect(guardRedirect(fakeMe(verified: false), Uri.parse('/settings')), isNull);
    });

    test('operators have no creator area', () {
      expect(guardRedirect(fakeMe(role: Role.operator_), Uri.parse('/creator')), '/');
    });

    test('signed-in users leave login and signup', () {
      expect(guardRedirect(fakeMe(), Uri.parse('/login')), '/');
      expect(guardRedirect(fakeMe(), Uri.parse('/login?next=%2Fsettings')), '/settings');
      expect(guardRedirect(fakeMe(), Uri.parse('/signup')), '/');
      expect(guardRedirect(fakeMe(), Uri.parse('/verify-email')), isNull);
    });
  });

  group('AuthTokenInterceptor', () {
    test('adds the bearer header and drops the session on 401 of an authenticated request', () async {
      final holder = SessionTokenHolder()..token = 'tok';
      var expired = 0;
      holder.onUnauthorized = () => expired++;
      final adapter = _StatusAdapter(401);
      final dio = buildApiDio('http://localhost:1', holder)..httpClientAdapter = adapter;

      await expectLater(dio.get<Object>('/me'), throwsA(isA<DioException>()));
      expect(adapter.lastAuthorization, 'Bearer tok');
      expect(holder.token, isNull);
      expect(expired, 1);

      // 401 of a request without a token (a failed login, for example) leaves the state alone.
      await expectLater(dio.post<Object>('/auth/login'), throwsA(isA<DioException>()));
      expect(adapter.lastAuthorization, isNull);
      expect(expired, 1);
    });

    test('the API base URL gets the /v1 prefix', () {
      final dio = buildApiDio('http://localhost:4011/', SessionTokenHolder());
      expect(dio.options.baseUrl, 'http://localhost:4011/v1');
    });
  });

  test('the default API base URL is the mock on 4010', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    expect(container.read(dioProvider).options.baseUrl, 'http://localhost:4010/v1');
  });
}

class _StatusAdapter implements HttpClientAdapter {
  _StatusAdapter(this.status);

  final int status;
  String? lastAuthorization;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    lastAuthorization = options.headers['Authorization'] as String?;
    return ResponseBody.fromString(
      '{}',
      status,
      headers: {
        Headers.contentTypeHeader: ['application/problem+json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
