// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_channel_list.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$PublicChannelListCWProxy {
  PublicChannelList data(List<PublicChannel> data);

  PublicChannelList nextCursor(String? nextCursor);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `PublicChannelList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// PublicChannelList(...).copyWith(id: 12, name: "My name")
  /// ````
  PublicChannelList call({List<PublicChannel> data, String? nextCursor});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfPublicChannelList.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfPublicChannelList.copyWith.fieldName(...)`
class _$PublicChannelListCWProxyImpl implements _$PublicChannelListCWProxy {
  const _$PublicChannelListCWProxyImpl(this._value);

  final PublicChannelList _value;

  @override
  PublicChannelList data(List<PublicChannel> data) => this(data: data);

  @override
  PublicChannelList nextCursor(String? nextCursor) =>
      this(nextCursor: nextCursor);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `PublicChannelList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// PublicChannelList(...).copyWith(id: 12, name: "My name")
  /// ````
  PublicChannelList call({
    Object? data = const $CopyWithPlaceholder(),
    Object? nextCursor = const $CopyWithPlaceholder(),
  }) {
    return PublicChannelList(
      data: data == const $CopyWithPlaceholder()
          ? _value.data
          // ignore: cast_nullable_to_non_nullable
          : data as List<PublicChannel>,
      nextCursor: nextCursor == const $CopyWithPlaceholder()
          ? _value.nextCursor
          // ignore: cast_nullable_to_non_nullable
          : nextCursor as String?,
    );
  }
}

extension $PublicChannelListCopyWith on PublicChannelList {
  /// Returns a callable class that can be used as follows: `instanceOfPublicChannelList.copyWith(...)` or like so:`instanceOfPublicChannelList.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$PublicChannelListCWProxy get copyWith =>
      _$PublicChannelListCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicChannelList _$PublicChannelListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('PublicChannelList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['data', 'next_cursor']);
      final val = PublicChannelList(
        data: $checkedConvert(
          'data',
          (v) => (v as List<dynamic>)
              .map((e) => PublicChannel.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('next_cursor', (v) => v as String?),
      );
      return val;
    }, fieldKeyMap: const {'nextCursor': 'next_cursor'});

Map<String, dynamic> _$PublicChannelListToJson(PublicChannelList instance) =>
    <String, dynamic>{
      'data': instance.data.map((e) => e.toJson()).toList(),
      'next_cursor': instance.nextCursor,
    };
