// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chat_ban.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$ChatBanCWProxy {
  ChatBan userId(String userId);

  ChatBan displayName(String displayName);

  ChatBan bannedAt(DateTime bannedAt);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ChatBan(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ChatBan(...).copyWith(id: 12, name: "My name")
  /// ````
  ChatBan call({String userId, String displayName, DateTime bannedAt});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfChatBan.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfChatBan.copyWith.fieldName(...)`
class _$ChatBanCWProxyImpl implements _$ChatBanCWProxy {
  const _$ChatBanCWProxyImpl(this._value);

  final ChatBan _value;

  @override
  ChatBan userId(String userId) => this(userId: userId);

  @override
  ChatBan displayName(String displayName) => this(displayName: displayName);

  @override
  ChatBan bannedAt(DateTime bannedAt) => this(bannedAt: bannedAt);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ChatBan(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ChatBan(...).copyWith(id: 12, name: "My name")
  /// ````
  ChatBan call({
    Object? userId = const $CopyWithPlaceholder(),
    Object? displayName = const $CopyWithPlaceholder(),
    Object? bannedAt = const $CopyWithPlaceholder(),
  }) {
    return ChatBan(
      userId: userId == const $CopyWithPlaceholder()
          ? _value.userId
          // ignore: cast_nullable_to_non_nullable
          : userId as String,
      displayName: displayName == const $CopyWithPlaceholder()
          ? _value.displayName
          // ignore: cast_nullable_to_non_nullable
          : displayName as String,
      bannedAt: bannedAt == const $CopyWithPlaceholder()
          ? _value.bannedAt
          // ignore: cast_nullable_to_non_nullable
          : bannedAt as DateTime,
    );
  }
}

extension $ChatBanCopyWith on ChatBan {
  /// Returns a callable class that can be used as follows: `instanceOfChatBan.copyWith(...)` or like so:`instanceOfChatBan.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$ChatBanCWProxy get copyWith => _$ChatBanCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChatBan _$ChatBanFromJson(Map<String, dynamic> json) => $checkedCreate(
  'ChatBan',
  json,
  ($checkedConvert) {
    $checkKeys(
      json,
      requiredKeys: const ['user_id', 'display_name', 'banned_at'],
    );
    final val = ChatBan(
      userId: $checkedConvert('user_id', (v) => v as String),
      displayName: $checkedConvert('display_name', (v) => v as String),
      bannedAt: $checkedConvert(
        'banned_at',
        (v) => DateTime.parse(v as String),
      ),
    );
    return val;
  },
  fieldKeyMap: const {
    'userId': 'user_id',
    'displayName': 'display_name',
    'bannedAt': 'banned_at',
  },
);

Map<String, dynamic> _$ChatBanToJson(ChatBan instance) => <String, dynamic>{
  'user_id': instance.userId,
  'display_name': instance.displayName,
  'banned_at': instance.bannedAt.toIso8601String(),
};
