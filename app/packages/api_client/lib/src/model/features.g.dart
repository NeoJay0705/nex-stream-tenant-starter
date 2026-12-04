// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'features.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$FeaturesCWProxy {
  Features replaysAndChat(bool replaysAndChat);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Features(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Features(...).copyWith(id: 12, name: "My name")
  /// ````
  Features call({bool replaysAndChat});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfFeatures.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfFeatures.copyWith.fieldName(...)`
class _$FeaturesCWProxyImpl implements _$FeaturesCWProxy {
  const _$FeaturesCWProxyImpl(this._value);

  final Features _value;

  @override
  Features replaysAndChat(bool replaysAndChat) =>
      this(replaysAndChat: replaysAndChat);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Features(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Features(...).copyWith(id: 12, name: "My name")
  /// ````
  Features call({Object? replaysAndChat = const $CopyWithPlaceholder()}) {
    return Features(
      replaysAndChat: replaysAndChat == const $CopyWithPlaceholder()
          ? _value.replaysAndChat
          // ignore: cast_nullable_to_non_nullable
          : replaysAndChat as bool,
    );
  }
}

extension $FeaturesCopyWith on Features {
  /// Returns a callable class that can be used as follows: `instanceOfFeatures.copyWith(...)` or like so:`instanceOfFeatures.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$FeaturesCWProxy get copyWith => _$FeaturesCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Features _$FeaturesFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Features', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['replays_and_chat']);
      final val = Features(
        replaysAndChat: $checkedConvert('replays_and_chat', (v) => v as bool),
      );
      return val;
    }, fieldKeyMap: const {'replaysAndChat': 'replays_and_chat'});

Map<String, dynamic> _$FeaturesToJson(Features instance) => <String, dynamic>{
  'replays_and_chat': instance.replaysAndChat,
};
