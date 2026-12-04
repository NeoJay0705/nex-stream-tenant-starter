// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'replay.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$ReplayCWProxy {
  Replay id(String id);

  Replay handle(String handle);

  Replay displayName(String displayName);

  Replay title(String? title);

  Replay startedAt(DateTime startedAt);

  Replay durationSecs(int durationSecs);

  Replay state(ReplayState state);

  Replay playbackUrl(String? playbackUrl);

  Replay chatReplayUrl(String? chatReplayUrl);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Replay(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Replay(...).copyWith(id: 12, name: "My name")
  /// ````
  Replay call({
    String id,
    String handle,
    String displayName,
    String? title,
    DateTime startedAt,
    int durationSecs,
    ReplayState state,
    String? playbackUrl,
    String? chatReplayUrl,
  });
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfReplay.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfReplay.copyWith.fieldName(...)`
class _$ReplayCWProxyImpl implements _$ReplayCWProxy {
  const _$ReplayCWProxyImpl(this._value);

  final Replay _value;

  @override
  Replay id(String id) => this(id: id);

  @override
  Replay handle(String handle) => this(handle: handle);

  @override
  Replay displayName(String displayName) => this(displayName: displayName);

  @override
  Replay title(String? title) => this(title: title);

  @override
  Replay startedAt(DateTime startedAt) => this(startedAt: startedAt);

  @override
  Replay durationSecs(int durationSecs) => this(durationSecs: durationSecs);

  @override
  Replay state(ReplayState state) => this(state: state);

  @override
  Replay playbackUrl(String? playbackUrl) => this(playbackUrl: playbackUrl);

  @override
  Replay chatReplayUrl(String? chatReplayUrl) =>
      this(chatReplayUrl: chatReplayUrl);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Replay(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Replay(...).copyWith(id: 12, name: "My name")
  /// ````
  Replay call({
    Object? id = const $CopyWithPlaceholder(),
    Object? handle = const $CopyWithPlaceholder(),
    Object? displayName = const $CopyWithPlaceholder(),
    Object? title = const $CopyWithPlaceholder(),
    Object? startedAt = const $CopyWithPlaceholder(),
    Object? durationSecs = const $CopyWithPlaceholder(),
    Object? state = const $CopyWithPlaceholder(),
    Object? playbackUrl = const $CopyWithPlaceholder(),
    Object? chatReplayUrl = const $CopyWithPlaceholder(),
  }) {
    return Replay(
      id: id == const $CopyWithPlaceholder()
          ? _value.id
          // ignore: cast_nullable_to_non_nullable
          : id as String,
      handle: handle == const $CopyWithPlaceholder()
          ? _value.handle
          // ignore: cast_nullable_to_non_nullable
          : handle as String,
      displayName: displayName == const $CopyWithPlaceholder()
          ? _value.displayName
          // ignore: cast_nullable_to_non_nullable
          : displayName as String,
      title: title == const $CopyWithPlaceholder()
          ? _value.title
          // ignore: cast_nullable_to_non_nullable
          : title as String?,
      startedAt: startedAt == const $CopyWithPlaceholder()
          ? _value.startedAt
          // ignore: cast_nullable_to_non_nullable
          : startedAt as DateTime,
      durationSecs: durationSecs == const $CopyWithPlaceholder()
          ? _value.durationSecs
          // ignore: cast_nullable_to_non_nullable
          : durationSecs as int,
      state: state == const $CopyWithPlaceholder()
          ? _value.state
          // ignore: cast_nullable_to_non_nullable
          : state as ReplayState,
      playbackUrl: playbackUrl == const $CopyWithPlaceholder()
          ? _value.playbackUrl
          // ignore: cast_nullable_to_non_nullable
          : playbackUrl as String?,
      chatReplayUrl: chatReplayUrl == const $CopyWithPlaceholder()
          ? _value.chatReplayUrl
          // ignore: cast_nullable_to_non_nullable
          : chatReplayUrl as String?,
    );
  }
}

extension $ReplayCopyWith on Replay {
  /// Returns a callable class that can be used as follows: `instanceOfReplay.copyWith(...)` or like so:`instanceOfReplay.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$ReplayCWProxy get copyWith => _$ReplayCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Replay _$ReplayFromJson(Map<String, dynamic> json) => $checkedCreate(
  'Replay',
  json,
  ($checkedConvert) {
    $checkKeys(
      json,
      requiredKeys: const [
        'id',
        'handle',
        'display_name',
        'title',
        'started_at',
        'duration_secs',
        'state',
        'playback_url',
        'chat_replay_url',
      ],
    );
    final val = Replay(
      id: $checkedConvert('id', (v) => v as String),
      handle: $checkedConvert('handle', (v) => v as String),
      displayName: $checkedConvert('display_name', (v) => v as String),
      title: $checkedConvert('title', (v) => v as String?),
      startedAt: $checkedConvert(
        'started_at',
        (v) => DateTime.parse(v as String),
      ),
      durationSecs: $checkedConvert('duration_secs', (v) => (v as num).toInt()),
      state: $checkedConvert(
        'state',
        (v) => $enumDecode(_$ReplayStateEnumMap, v),
      ),
      playbackUrl: $checkedConvert('playback_url', (v) => v as String?),
      chatReplayUrl: $checkedConvert('chat_replay_url', (v) => v as String?),
    );
    return val;
  },
  fieldKeyMap: const {
    'displayName': 'display_name',
    'startedAt': 'started_at',
    'durationSecs': 'duration_secs',
    'playbackUrl': 'playback_url',
    'chatReplayUrl': 'chat_replay_url',
  },
);

Map<String, dynamic> _$ReplayToJson(Replay instance) => <String, dynamic>{
  'id': instance.id,
  'handle': instance.handle,
  'display_name': instance.displayName,
  'title': instance.title,
  'started_at': instance.startedAt.toIso8601String(),
  'duration_secs': instance.durationSecs,
  'state': _$ReplayStateEnumMap[instance.state]!,
  'playback_url': instance.playbackUrl,
  'chat_replay_url': instance.chatReplayUrl,
};

const _$ReplayStateEnumMap = {
  ReplayState.processing: 'processing',
  ReplayState.ready: 'ready',
  ReplayState.failed: 'failed',
};
