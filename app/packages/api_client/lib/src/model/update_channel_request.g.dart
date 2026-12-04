// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_channel_request.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$UpdateChannelRequestCWProxy {
  UpdateChannelRequest title(String? title);

  UpdateChannelRequest qualityMode(QualityMode? qualityMode);

  UpdateChannelRequest saveReplays(bool? saveReplays);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `UpdateChannelRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// UpdateChannelRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  UpdateChannelRequest call({
    String? title,
    QualityMode? qualityMode,
    bool? saveReplays,
  });
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfUpdateChannelRequest.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfUpdateChannelRequest.copyWith.fieldName(...)`
class _$UpdateChannelRequestCWProxyImpl
    implements _$UpdateChannelRequestCWProxy {
  const _$UpdateChannelRequestCWProxyImpl(this._value);

  final UpdateChannelRequest _value;

  @override
  UpdateChannelRequest title(String? title) => this(title: title);

  @override
  UpdateChannelRequest qualityMode(QualityMode? qualityMode) =>
      this(qualityMode: qualityMode);

  @override
  UpdateChannelRequest saveReplays(bool? saveReplays) =>
      this(saveReplays: saveReplays);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `UpdateChannelRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// UpdateChannelRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  UpdateChannelRequest call({
    Object? title = const $CopyWithPlaceholder(),
    Object? qualityMode = const $CopyWithPlaceholder(),
    Object? saveReplays = const $CopyWithPlaceholder(),
  }) {
    return UpdateChannelRequest(
      title: title == const $CopyWithPlaceholder()
          ? _value.title
          // ignore: cast_nullable_to_non_nullable
          : title as String?,
      qualityMode: qualityMode == const $CopyWithPlaceholder()
          ? _value.qualityMode
          // ignore: cast_nullable_to_non_nullable
          : qualityMode as QualityMode?,
      saveReplays: saveReplays == const $CopyWithPlaceholder()
          ? _value.saveReplays
          // ignore: cast_nullable_to_non_nullable
          : saveReplays as bool?,
    );
  }
}

extension $UpdateChannelRequestCopyWith on UpdateChannelRequest {
  /// Returns a callable class that can be used as follows: `instanceOfUpdateChannelRequest.copyWith(...)` or like so:`instanceOfUpdateChannelRequest.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$UpdateChannelRequestCWProxy get copyWith =>
      _$UpdateChannelRequestCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateChannelRequest _$UpdateChannelRequestFromJson(
  Map<String, dynamic> json,
) => $checkedCreate(
  'UpdateChannelRequest',
  json,
  ($checkedConvert) {
    final val = UpdateChannelRequest(
      title: $checkedConvert('title', (v) => v as String?),
      qualityMode: $checkedConvert(
        'quality_mode',
        (v) => $enumDecodeNullable(_$QualityModeEnumMap, v),
      ),
      saveReplays: $checkedConvert('save_replays', (v) => v as bool?),
    );
    return val;
  },
  fieldKeyMap: const {
    'qualityMode': 'quality_mode',
    'saveReplays': 'save_replays',
  },
);

Map<String, dynamic> _$UpdateChannelRequestToJson(
  UpdateChannelRequest instance,
) => <String, dynamic>{
  'title': ?instance.title,
  'quality_mode': ?_$QualityModeEnumMap[instance.qualityMode],
  'save_replays': ?instance.saveReplays,
};

const _$QualityModeEnumMap = {
  QualityMode.sourceOnly: 'source_only',
  QualityMode.abr: 'abr',
};
