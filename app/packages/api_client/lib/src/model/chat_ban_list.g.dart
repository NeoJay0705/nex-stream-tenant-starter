// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chat_ban_list.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$ChatBanListCWProxy {
  ChatBanList data(List<ChatBan> data);

  ChatBanList nextCursor(String? nextCursor);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ChatBanList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ChatBanList(...).copyWith(id: 12, name: "My name")
  /// ````
  ChatBanList call({List<ChatBan> data, String? nextCursor});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfChatBanList.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfChatBanList.copyWith.fieldName(...)`
class _$ChatBanListCWProxyImpl implements _$ChatBanListCWProxy {
  const _$ChatBanListCWProxyImpl(this._value);

  final ChatBanList _value;

  @override
  ChatBanList data(List<ChatBan> data) => this(data: data);

  @override
  ChatBanList nextCursor(String? nextCursor) => this(nextCursor: nextCursor);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ChatBanList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ChatBanList(...).copyWith(id: 12, name: "My name")
  /// ````
  ChatBanList call({
    Object? data = const $CopyWithPlaceholder(),
    Object? nextCursor = const $CopyWithPlaceholder(),
  }) {
    return ChatBanList(
      data: data == const $CopyWithPlaceholder()
          ? _value.data
          // ignore: cast_nullable_to_non_nullable
          : data as List<ChatBan>,
      nextCursor: nextCursor == const $CopyWithPlaceholder()
          ? _value.nextCursor
          // ignore: cast_nullable_to_non_nullable
          : nextCursor as String?,
    );
  }
}

extension $ChatBanListCopyWith on ChatBanList {
  /// Returns a callable class that can be used as follows: `instanceOfChatBanList.copyWith(...)` or like so:`instanceOfChatBanList.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$ChatBanListCWProxy get copyWith => _$ChatBanListCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChatBanList _$ChatBanListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ChatBanList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['data', 'next_cursor']);
      final val = ChatBanList(
        data: $checkedConvert(
          'data',
          (v) => (v as List<dynamic>)
              .map((e) => ChatBan.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('next_cursor', (v) => v as String?),
      );
      return val;
    }, fieldKeyMap: const {'nextCursor': 'next_cursor'});

Map<String, dynamic> _$ChatBanListToJson(ChatBanList instance) =>
    <String, dynamic>{
      'data': instance.data.map((e) => e.toJson()).toList(),
      'next_cursor': instance.nextCursor,
    };
