import 'package:api_client/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_providers.dart';
import '../../core/api_error.dart';
import '../../core/config.dart';
import 'chat_client.dart';
import 'chat_protocol.dart';

/// Chat calls of the starter backend: the chat token, the owner's moderation, the banned users and the chat replay
/// pages. Every failure is an [ApiException].
class ChatRepository {
  ChatRepository({required this.chat, required this.creator, required this.dio, required this.apiBaseUrl});

  final ChatApi chat;
  final CreatorApi creator;
  final Dio dio;
  final String apiBaseUrl;

  Future<T> _call<T>(Future<T> Function() fn) async {
    try {
      return await fn();
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  /// A chat token for [handle] (E3): a user token with a session, a guest token without. 404: chat unavailable.
  Future<ChatTokenData> token(String handle) async {
    final t = (await _call(() => chat.createChatToken(handle: handle))).data!;
    return ChatTokenData(wsUrl: t.wsUrl, token: t.token);
  }

  Future<void> deleteMessage(String id) => _call(() => creator.deleteChatMessage(id: id));

  Future<void> ban(String userId) => _call(() => creator.banChatUser(userId: userId));

  Future<void> unban(String userId) => _call(() => creator.unbanChatUser(userId: userId));

  Future<ChatBanList> bans({String? cursor}) async => (await _call(() => creator.listChatBans(cursor: cursor))).data!;

  /// `GET {chatReplayUrl}?from_ms=&limit=`; [chatReplayUrl] is a path relative to the API origin (no session needed).
  Future<ChatReplayPage> replayPage(String chatReplayUrl, int fromMs, {int limit = 100}) async {
    final uri = Uri.parse(apiBaseUrl)
        .resolve(chatReplayUrl)
        .replace(queryParameters: {'from_ms': '${fromMs < 0 ? 0 : fromMs}', 'limit': '$limit'});
    final res = await _call(() => dio.getUri<Object?>(uri));
    final page = parseChatReplayResponse(res.data);
    if (page == null) throw const ApiException(status: 500);
    return page;
  }
}

final chatRepositoryProvider = Provider<ChatRepository>(
  (ref) => ChatRepository(
    chat: ref.watch(chatApiProvider),
    creator: ref.watch(creatorApiProvider),
    dio: ref.watch(dioProvider),
    apiBaseUrl: ref.watch(apiBaseUrlProvider),
  ),
);
