// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'replay_list.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$ReplayListCWProxy {
  ReplayList data(List<Replay> data);

  ReplayList nextCursor(String? nextCursor);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ReplayList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ReplayList(...).copyWith(id: 12, name: "My name")
  /// ````
  ReplayList call({List<Replay> data, String? nextCursor});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfReplayList.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfReplayList.copyWith.fieldName(...)`
class _$ReplayListCWProxyImpl implements _$ReplayListCWProxy {
  const _$ReplayListCWProxyImpl(this._value);

  final ReplayList _value;

  @override
  ReplayList data(List<Replay> data) => this(data: data);

  @override
  ReplayList nextCursor(String? nextCursor) => this(nextCursor: nextCursor);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `ReplayList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// ReplayList(...).copyWith(id: 12, name: "My name")
  /// ````
  ReplayList call({
    Object? data = const $CopyWithPlaceholder(),
    Object? nextCursor = const $CopyWithPlaceholder(),
  }) {
    return ReplayList(
      data: data == const $CopyWithPlaceholder()
          ? _value.data
          // ignore: cast_nullable_to_non_nullable
          : data as List<Replay>,
      nextCursor: nextCursor == const $CopyWithPlaceholder()
          ? _value.nextCursor
          // ignore: cast_nullable_to_non_nullable
          : nextCursor as String?,
    );
  }
}

extension $ReplayListCopyWith on ReplayList {
  /// Returns a callable class that can be used as follows: `instanceOfReplayList.copyWith(...)` or like so:`instanceOfReplayList.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$ReplayListCWProxy get copyWith => _$ReplayListCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReplayList _$ReplayListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('ReplayList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['data', 'next_cursor']);
      final val = ReplayList(
        data: $checkedConvert(
          'data',
          (v) => (v as List<dynamic>)
              .map((e) => Replay.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('next_cursor', (v) => v as String?),
      );
      return val;
    }, fieldKeyMap: const {'nextCursor': 'next_cursor'});

Map<String, dynamic> _$ReplayListToJson(ReplayList instance) =>
    <String, dynamic>{
      'data': instance.data.map((e) => e.toJson()).toList(),
      'next_cursor': instance.nextCursor,
    };
