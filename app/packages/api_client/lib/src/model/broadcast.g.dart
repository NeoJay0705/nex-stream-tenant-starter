// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'broadcast.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$BroadcastCWProxy {
  Broadcast startedAt(DateTime startedAt);

  Broadcast endedAt(DateTime? endedAt);

  Broadcast state(BroadcastState state);

  Broadcast replay(BroadcastReplay? replay);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Broadcast(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Broadcast(...).copyWith(id: 12, name: "My name")
  /// ````
  Broadcast call({
    DateTime startedAt,
    DateTime? endedAt,
    BroadcastState state,
    BroadcastReplay? replay,
  });
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfBroadcast.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfBroadcast.copyWith.fieldName(...)`
class _$BroadcastCWProxyImpl implements _$BroadcastCWProxy {
  const _$BroadcastCWProxyImpl(this._value);

  final Broadcast _value;

  @override
  Broadcast startedAt(DateTime startedAt) => this(startedAt: startedAt);

  @override
  Broadcast endedAt(DateTime? endedAt) => this(endedAt: endedAt);

  @override
  Broadcast state(BroadcastState state) => this(state: state);

  @override
  Broadcast replay(BroadcastReplay? replay) => this(replay: replay);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Broadcast(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Broadcast(...).copyWith(id: 12, name: "My name")
  /// ````
  Broadcast call({
    Object? startedAt = const $CopyWithPlaceholder(),
    Object? endedAt = const $CopyWithPlaceholder(),
    Object? state = const $CopyWithPlaceholder(),
    Object? replay = const $CopyWithPlaceholder(),
  }) {
    return Broadcast(
      startedAt: startedAt == const $CopyWithPlaceholder()
          ? _value.startedAt
          // ignore: cast_nullable_to_non_nullable
          : startedAt as DateTime,
      endedAt: endedAt == const $CopyWithPlaceholder()
          ? _value.endedAt
          // ignore: cast_nullable_to_non_nullable
          : endedAt as DateTime?,
      state: state == const $CopyWithPlaceholder()
          ? _value.state
          // ignore: cast_nullable_to_non_nullable
          : state as BroadcastState,
      replay: replay == const $CopyWithPlaceholder()
          ? _value.replay
          // ignore: cast_nullable_to_non_nullable
          : replay as BroadcastReplay?,
    );
  }
}

extension $BroadcastCopyWith on Broadcast {
  /// Returns a callable class that can be used as follows: `instanceOfBroadcast.copyWith(...)` or like so:`instanceOfBroadcast.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$BroadcastCWProxy get copyWith => _$BroadcastCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Broadcast _$BroadcastFromJson(Map<String, dynamic> json) => $checkedCreate(
  'Broadcast',
  json,
  ($checkedConvert) {
    $checkKeys(
      json,
      requiredKeys: const ['started_at', 'ended_at', 'state', 'replay'],
    );
    final val = Broadcast(
      startedAt: $checkedConvert(
        'started_at',
        (v) => DateTime.parse(v as String),
      ),
      endedAt: $checkedConvert(
        'ended_at',
        (v) => v == null ? null : DateTime.parse(v as String),
      ),
      state: $checkedConvert(
        'state',
        (v) => $enumDecode(_$BroadcastStateEnumMap, v),
      ),
      replay: $checkedConvert(
        'replay',
        (v) => v == null
            ? null
            : BroadcastReplay.fromJson(v as Map<String, dynamic>),
      ),
    );
    return val;
  },
  fieldKeyMap: const {'startedAt': 'started_at', 'endedAt': 'ended_at'},
);

Map<String, dynamic> _$BroadcastToJson(Broadcast instance) => <String, dynamic>{
  'started_at': instance.startedAt.toIso8601String(),
  'ended_at': instance.endedAt?.toIso8601String(),
  'state': _$BroadcastStateEnumMap[instance.state]!,
  'replay': instance.replay?.toJson(),
};

const _$BroadcastStateEnumMap = {
  BroadcastState.live: 'live',
  BroadcastState.interrupted: 'interrupted',
  BroadcastState.ended: 'ended',
};
