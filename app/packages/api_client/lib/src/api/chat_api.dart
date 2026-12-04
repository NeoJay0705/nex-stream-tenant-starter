//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

// ignore: unused_import
import 'dart:convert';
import 'package:api_client/src/deserialize.dart';
import 'package:dio/dio.dart';

import 'package:api_client/src/model/chat_token.dart';
import 'package:api_client/src/model/problem.dart';

class ChatApi {

  final Dio _dio;

  const ChatApi(this._dio);

  /// Get a chat token and the chat WebSocket URL
  /// The session is optional. A valid session gives a user token (a verified user can post, an unverified user or an operator reads only); no session, or a revoked or unknown one, gives a guest token (read only). It is never a 401. A suspended user has no session, so gets a guest token. The token lives 5 minutes; the chat server closes the socket with &#x60;4001&#x60; at expiry and the client requests a new token. The token is sent in the first &#x60;auth&#x60; frame, not in the URL. &#x60;ws_url&#x60; is a path relative to the API origin (clients switch &#x60;http&#x60; to &#x60;ws&#x60;). Offline channels get a token too (the room is closed). Protocol: &#x60;chat-protocol.md&#x60;. 404 when the handle is unknown, the channel is &#x60;preparing&#x60;, the channel is disabled, the owner is suspended or the account was deleted. 
  ///
  /// Parameters:
  /// * [handle] - Channel handle (lowercase).
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ChatToken] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ChatToken>> createChatToken({ 
    required String handle,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/channels/{handle}/chat-token'.replaceAll('{' r'handle' '}', Uri.encodeComponent(handle.toString()),);
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        ...?headers,
      },
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {
            'type': 'apiKey',
            'name': 'cookieAuth',
            'keyName': 'sid',
            'where': '',
          },{
            'type': 'http',
            'scheme': 'bearer',
            'name': 'bearerAuth',
          },
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    ChatToken? _responseData;

    try {
final rawData = _response.data;
_responseData = rawData == null ? null : deserialize<ChatToken, ChatToken>(rawData, 'ChatToken', growable: true);

    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ChatToken>(
      data: _responseData,
      headers: _response.headers,
      isRedirect: _response.isRedirect,
      requestOptions: _response.requestOptions,
      redirects: _response.redirects,
      statusCode: _response.statusCode,
      statusMessage: _response.statusMessage,
      extra: _response.extra,
    );
  }

}
