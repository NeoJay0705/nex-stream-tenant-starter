// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_channel.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$PublicChannelCWProxy {
  PublicChannel handle(String handle);

  PublicChannel displayName(String displayName);

  PublicChannel title(String? title);

  PublicChannel coverUrl(String? coverUrl);

  PublicChannel status(PublicChannelStatus status);

  PublicChannel viewerCount(int viewerCount);

  PublicChannel playbackUrl(String? playbackUrl);

  PublicChannel rewind(bool rewind);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `PublicChannel(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// PublicChannel(...).copyWith(id: 12, name: "My name")
  /// ````
  PublicChannel call({
    String handle,
    String displayName,
    String? title,
    String? coverUrl,
    PublicChannelStatus status,
    int viewerCount,
    String? playbackUrl,
    bool rewind,
  });
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfPublicChannel.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfPublicChannel.copyWith.fieldName(...)`
class _$PublicChannelCWProxyImpl implements _$PublicChannelCWProxy {
  const _$PublicChannelCWProxyImpl(this._value);

  final PublicChannel _value;

  @override
  PublicChannel handle(String handle) => this(handle: handle);

  @override
  PublicChannel displayName(String displayName) =>
      this(displayName: displayName);

  @override
  PublicChannel title(String? title) => this(title: title);

  @override
  PublicChannel coverUrl(String? coverUrl) => this(coverUrl: coverUrl);

  @override
  PublicChannel status(PublicChannelStatus status) => this(status: status);

  @override
  PublicChannel viewerCount(int viewerCount) => this(viewerCount: viewerCount);

  @override
  PublicChannel playbackUrl(String? playbackUrl) =>
      this(playbackUrl: playbackUrl);

  @override
  PublicChannel rewind(bool rewind) => this(rewind: rewind);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `PublicChannel(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// PublicChannel(...).copyWith(id: 12, name: "My name")
  /// ````
  PublicChannel call({
    Object? handle = const $CopyWithPlaceholder(),
    Object? displayName = const $CopyWithPlaceholder(),
    Object? title = const $CopyWithPlaceholder(),
    Object? coverUrl = const $CopyWithPlaceholder(),
    Object? status = const $CopyWithPlaceholder(),
    Object? viewerCount = const $CopyWithPlaceholder(),
    Object? playbackUrl = const $CopyWithPlaceholder(),
    Object? rewind = const $CopyWithPlaceholder(),
  }) {
    return PublicChannel(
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
      coverUrl: coverUrl == const $CopyWithPlaceholder()
          ? _value.coverUrl
          // ignore: cast_nullable_to_non_nullable
          : coverUrl as String?,
      status: status == const $CopyWithPlaceholder()
          ? _value.status
          // ignore: cast_nullable_to_non_nullable
          : status as PublicChannelStatus,
      viewerCount: viewerCount == const $CopyWithPlaceholder()
          ? _value.viewerCount
          // ignore: cast_nullable_to_non_nullable
          : viewerCount as int,
      playbackUrl: playbackUrl == const $CopyWithPlaceholder()
          ? _value.playbackUrl
          // ignore: cast_nullable_to_non_nullable
          : playbackUrl as String?,
      rewind: rewind == const $CopyWithPlaceholder()
          ? _value.rewind
          // ignore: cast_nullable_to_non_nullable
          : rewind as bool,
    );
  }
}

extension $PublicChannelCopyWith on PublicChannel {
  /// Returns a callable class that can be used as follows: `instanceOfPublicChannel.copyWith(...)` or like so:`instanceOfPublicChannel.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$PublicChannelCWProxy get copyWith => _$PublicChannelCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicChannel _$PublicChannelFromJson(Map<String, dynamic> json) =>
    $checkedCreate(
      'PublicChannel',
      json,
      ($checkedConvert) {
        $checkKeys(
          json,
          requiredKeys: const [
            'handle',
            'display_name',
            'title',
            'cover_url',
            'status',
            'viewer_count',
            'playback_url',
            'rewind',
          ],
        );
        final val = PublicChannel(
          handle: $checkedConvert('handle', (v) => v as String),
          displayName: $checkedConvert('display_name', (v) => v as String),
          title: $checkedConvert('title', (v) => v as String?),
          coverUrl: $checkedConvert('cover_url', (v) => v as String?),
          status: $checkedConvert(
            'status',
            (v) => $enumDecode(_$PublicChannelStatusEnumMap, v),
          ),
          viewerCount: $checkedConvert(
            'viewer_count',
            (v) => (v as num).toInt(),
          ),
          playbackUrl: $checkedConvert('playback_url', (v) => v as String?),
          rewind: $checkedConvert('rewind', (v) => v as bool),
        );
        return val;
      },
      fieldKeyMap: const {
        'displayName': 'display_name',
        'coverUrl': 'cover_url',
        'viewerCount': 'viewer_count',
        'playbackUrl': 'playback_url',
      },
    );

Map<String, dynamic> _$PublicChannelToJson(PublicChannel instance) =>
    <String, dynamic>{
      'handle': instance.handle,
      'display_name': instance.displayName,
      'title': instance.title,
      'cover_url': instance.coverUrl,
      'status': _$PublicChannelStatusEnumMap[instance.status]!,
      'viewer_count': instance.viewerCount,
      'playback_url': instance.playbackUrl,
      'rewind': instance.rewind,
    };

const _$PublicChannelStatusEnumMap = {
  PublicChannelStatus.offline: 'offline',
  PublicChannelStatus.live: 'live',
  PublicChannelStatus.reconnecting: 'reconnecting',
  PublicChannelStatus.disabled: 'disabled',
};
