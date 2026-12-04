// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chat_token.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$ChatTokenCWProxy {
  ChatToken wsUrl(String wsUrl);

  ChatToken token(String token);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ChatToken(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ChatToken(...).copyWith(id: 12, name: "My name")
  /// ````
  ChatToken call({String wsUrl, String token});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfChatToken.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfChatToken.copyWith.fieldName(...)`
class _$ChatTokenCWProxyImpl implements _$ChatTokenCWProxy {
  const _$ChatTokenCWProxyImpl(this._value);

  final ChatToken _value;

  @override
  ChatToken wsUrl(String wsUrl) => this(wsUrl: wsUrl);

  @override
  ChatToken token(String token) => this(token: token);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ChatToken(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ChatToken(...).copyWith(id: 12, name: "My name")
  /// ````
  ChatToken call({
    Object? wsUrl = const $CopyWithPlaceholder(),
    Object? token = const $CopyWithPlaceholder(),
  }) {
    return ChatToken(
      wsUrl: wsUrl == const $CopyWithPlaceholder()
          ? _value.wsUrl
          // ignore: cast_nullable_to_non_nullable
          : wsUrl as String,
      token: token == const $CopyWithPlaceholder()
          ? _value.token
          // ignore: cast_nullable_to_non_nullable
          : token as String,
    );
  }
}

extension $ChatTokenCopyWith on ChatToken {
  /// Returns a callable class that can be used as follows: `instanceOfChatToken.copyWith(...)` or like so:`instanceOfChatToken.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$ChatTokenCWProxy get copyWith => _$ChatTokenCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChatToken _$ChatTokenFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ChatToken', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['ws_url', 'token']);
      final val = ChatToken(
        wsUrl: $checkedConvert('ws_url', (v) => v as String),
        token: $checkedConvert('token', (v) => v as String),
      );
      return val;
    }, fieldKeyMap: const {'wsUrl': 'ws_url'});

Map<String, dynamic> _$ChatTokenToJson(ChatToken instance) => <String, dynamic>{
  'ws_url': instance.wsUrl,
  'token': instance.token,
};
