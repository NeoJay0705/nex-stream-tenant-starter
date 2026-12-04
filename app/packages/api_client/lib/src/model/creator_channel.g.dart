// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'creator_channel.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$CreatorChannelCWProxy {
  CreatorChannel status(CreatorChannelStatus status);

  CreatorChannel title(String? title);

  CreatorChannel coverUrl(String? coverUrl);

  CreatorChannel qualityMode(QualityMode qualityMode);

  CreatorChannel saveReplays(bool saveReplays);

  CreatorChannel serverUrl(String? serverUrl);

  CreatorChannel serverUrlChanged(bool serverUrlChanged);

  CreatorChannel currentBroadcastStartedAt(DateTime? currentBroadcastStartedAt);

  CreatorChannel recentBroadcasts(List<Broadcast> recentBroadcasts);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `CreatorChannel(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// CreatorChannel(...).copyWith(id: 12, name: "My name")
  /// ````
  CreatorChannel call({
    CreatorChannelStatus status,
    String? title,
    String? coverUrl,
    QualityMode qualityMode,
    bool saveReplays,
    String? serverUrl,
    bool serverUrlChanged,
    DateTime? currentBroadcastStartedAt,
    List<Broadcast> recentBroadcasts,
  });
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfCreatorChannel.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfCreatorChannel.copyWith.fieldName(...)`
class _$CreatorChannelCWProxyImpl implements _$CreatorChannelCWProxy {
  const _$CreatorChannelCWProxyImpl(this._value);

  final CreatorChannel _value;

  @override
  CreatorChannel status(CreatorChannelStatus status) => this(status: status);

  @override
  CreatorChannel title(String? title) => this(title: title);

  @override
  CreatorChannel coverUrl(String? coverUrl) => this(coverUrl: coverUrl);

  @override
  CreatorChannel qualityMode(QualityMode qualityMode) =>
      this(qualityMode: qualityMode);

  @override
  CreatorChannel saveReplays(bool saveReplays) =>
      this(saveReplays: saveReplays);

  @override
  CreatorChannel serverUrl(String? serverUrl) => this(serverUrl: serverUrl);

  @override
  CreatorChannel serverUrlChanged(bool serverUrlChanged) =>
      this(serverUrlChanged: serverUrlChanged);

  @override
  CreatorChannel currentBroadcastStartedAt(
    DateTime? currentBroadcastStartedAt,
  ) => this(currentBroadcastStartedAt: currentBroadcastStartedAt);

  @override
  CreatorChannel recentBroadcasts(List<Broadcast> recentBroadcasts) =>
      this(recentBroadcasts: recentBroadcasts);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `CreatorChannel(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// CreatorChannel(...).copyWith(id: 12, name: "My name")
  /// ````
  CreatorChannel call({
    Object? status = const $CopyWithPlaceholder(),
    Object? title = const $CopyWithPlaceholder(),
    Object? coverUrl = const $CopyWithPlaceholder(),
    Object? qualityMode = const $CopyWithPlaceholder(),
    Object? saveReplays = const $CopyWithPlaceholder(),
    Object? serverUrl = const $CopyWithPlaceholder(),
    Object? serverUrlChanged = const $CopyWithPlaceholder(),
    Object? currentBroadcastStartedAt = const $CopyWithPlaceholder(),
    Object? recentBroadcasts = const $CopyWithPlaceholder(),
  }) {
    return CreatorChannel(
      status: status == const $CopyWithPlaceholder()
          ? _value.status
          // ignore: cast_nullable_to_non_nullable
          : status as CreatorChannelStatus,
      title: title == const $CopyWithPlaceholder()
          ? _value.title
          // ignore: cast_nullable_to_non_nullable
          : title as String?,
      coverUrl: coverUrl == const $CopyWithPlaceholder()
          ? _value.coverUrl
          // ignore: cast_nullable_to_non_nullable
          : coverUrl as String?,
      qualityMode: qualityMode == const $CopyWithPlaceholder()
          ? _value.qualityMode
          // ignore: cast_nullable_to_non_nullable
          : qualityMode as QualityMode,
      saveReplays: saveReplays == const $CopyWithPlaceholder()
          ? _value.saveReplays
          // ignore: cast_nullable_to_non_nullable
          : saveReplays as bool,
      serverUrl: serverUrl == const $CopyWithPlaceholder()
          ? _value.serverUrl
          // ignore: cast_nullable_to_non_nullable
          : serverUrl as String?,
      serverUrlChanged: serverUrlChanged == const $CopyWithPlaceholder()
          ? _value.serverUrlChanged
          // ignore: cast_nullable_to_non_nullable
          : serverUrlChanged as bool,
      currentBroadcastStartedAt:
          currentBroadcastStartedAt == const $CopyWithPlaceholder()
          ? _value.currentBroadcastStartedAt
          // ignore: cast_nullable_to_non_nullable
          : currentBroadcastStartedAt as DateTime?,
      recentBroadcasts: recentBroadcasts == const $CopyWithPlaceholder()
          ? _value.recentBroadcasts
          // ignore: cast_nullable_to_non_nullable
          : recentBroadcasts as List<Broadcast>,
    );
  }
}

extension $CreatorChannelCopyWith on CreatorChannel {
  /// Returns a callable class that can be used as follows: `instanceOfCreatorChannel.copyWith(...)` or like so:`instanceOfCreatorChannel.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$CreatorChannelCWProxy get copyWith => _$CreatorChannelCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreatorChannel _$CreatorChannelFromJson(Map<String, dynamic> json) =>
    $checkedCreate(
      'CreatorChannel',
      json,
      ($checkedConvert) {
        $checkKeys(
          json,
          requiredKeys: const [
            'status',
            'title',
            'cover_url',
            'quality_mode',
            'save_replays',
            'server_url',
            'server_url_changed',
            'current_broadcast_started_at',
            'recent_broadcasts',
          ],
        );
        final val = CreatorChannel(
          status: $checkedConvert(
            'status',
            (v) => $enumDecode(_$CreatorChannelStatusEnumMap, v),
          ),
          title: $checkedConvert('title', (v) => v as String?),
          coverUrl: $checkedConvert('cover_url', (v) => v as String?),
          qualityMode: $checkedConvert(
            'quality_mode',
            (v) => $enumDecode(_$QualityModeEnumMap, v),
          ),
          saveReplays: $checkedConvert('save_replays', (v) => v as bool),
          serverUrl: $checkedConvert('server_url', (v) => v as String?),
          serverUrlChanged: $checkedConvert(
            'server_url_changed',
            (v) => v as bool,
          ),
          currentBroadcastStartedAt: $checkedConvert(
            'current_broadcast_started_at',
            (v) => v == null ? null : DateTime.parse(v as String),
          ),
          recentBroadcasts: $checkedConvert(
            'recent_broadcasts',
            (v) => (v as List<dynamic>)
                .map((e) => Broadcast.fromJson(e as Map<String, dynamic>))
                .toList(),
          ),
        );
        return val;
      },
      fieldKeyMap: const {
        'coverUrl': 'cover_url',
        'qualityMode': 'quality_mode',
        'saveReplays': 'save_replays',
        'serverUrl': 'server_url',
        'serverUrlChanged': 'server_url_changed',
        'currentBroadcastStartedAt': 'current_broadcast_started_at',
        'recentBroadcasts': 'recent_broadcasts',
      },
    );

Map<String, dynamic> _$CreatorChannelToJson(CreatorChannel instance) =>
    <String, dynamic>{
      'status': _$CreatorChannelStatusEnumMap[instance.status]!,
      'title': instance.title,
      'cover_url': instance.coverUrl,
      'quality_mode': _$QualityModeEnumMap[instance.qualityMode]!,
      'save_replays': instance.saveReplays,
      'server_url': instance.serverUrl,
      'server_url_changed': instance.serverUrlChanged,
      'current_broadcast_started_at': instance.currentBroadcastStartedAt
          ?.toIso8601String(),
      'recent_broadcasts': instance.recentBroadcasts
          .map((e) => e.toJson())
          .toList(),
    };

const _$CreatorChannelStatusEnumMap = {
  CreatorChannelStatus.preparing: 'preparing',
  CreatorChannelStatus.offline: 'offline',
  CreatorChannelStatus.live: 'live',
  CreatorChannelStatus.reconnecting: 'reconnecting',
  CreatorChannelStatus.disabled: 'disabled',
};

const _$QualityModeEnumMap = {
  QualityMode.sourceOnly: 'source_only',
  QualityMode.abr: 'abr',
};
