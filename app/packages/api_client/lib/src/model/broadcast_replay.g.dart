// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'broadcast_replay.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$BroadcastReplayCWProxy {
  BroadcastReplay id(String id);

  BroadcastReplay state(ReplayState state);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `BroadcastReplay(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// BroadcastReplay(...).copyWith(id: 12, name: "My name")
  /// ````
  BroadcastReplay call({String id, ReplayState state});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfBroadcastReplay.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfBroadcastReplay.copyWith.fieldName(...)`
class _$BroadcastReplayCWProxyImpl implements _$BroadcastReplayCWProxy {
  const _$BroadcastReplayCWProxyImpl(this._value);

  final BroadcastReplay _value;

  @override
  BroadcastReplay id(String id) => this(id: id);

  @override
  BroadcastReplay state(ReplayState state) => this(state: state);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `BroadcastReplay(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// BroadcastReplay(...).copyWith(id: 12, name: "My name")
  /// ````
  BroadcastReplay call({
    Object? id = const $CopyWithPlaceholder(),
    Object? state = const $CopyWithPlaceholder(),
  }) {
    return BroadcastReplay(
      id: id == const $CopyWithPlaceholder()
          ? _value.id
          // ignore: cast_nullable_to_non_nullable
          : id as String,
      state: state == const $CopyWithPlaceholder()
          ? _value.state
          // ignore: cast_nullable_to_non_nullable
          : state as ReplayState,
    );
  }
}

extension $BroadcastReplayCopyWith on BroadcastReplay {
  /// Returns a callable class that can be used as follows: `instanceOfBroadcastReplay.copyWith(...)` or like so:`instanceOfBroadcastReplay.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$BroadcastReplayCWProxy get copyWith => _$BroadcastReplayCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BroadcastReplay _$BroadcastReplayFromJson(Map<String, dynamic> json) =>
    $checkedCreate('BroadcastReplay', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['id', 'state']);
      final val = BroadcastReplay(
        id: $checkedConvert('id', (v) => v as String),
        state: $checkedConvert(
          'state',
          (v) => $enumDecode(_$ReplayStateEnumMap, v),
        ),
      );
      return val;
    });

Map<String, dynamic> _$BroadcastReplayToJson(BroadcastReplay instance) =>
    <String, dynamic>{
      'id': instance.id,
      'state': _$ReplayStateEnumMap[instance.state]!,
    };

const _$ReplayStateEnumMap = {
  ReplayState.processing: 'processing',
  ReplayState.ready: 'ready',
  ReplayState.failed: 'failed',
};
