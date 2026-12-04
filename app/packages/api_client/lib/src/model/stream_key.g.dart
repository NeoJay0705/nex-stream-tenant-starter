// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stream_key.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$StreamKeyCWProxy {
  StreamKey streamKey(String streamKey);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `StreamKey(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// StreamKey(...).copyWith(id: 12, name: "My name")
  /// ````
  StreamKey call({String streamKey});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfStreamKey.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfStreamKey.copyWith.fieldName(...)`
class _$StreamKeyCWProxyImpl implements _$StreamKeyCWProxy {
  const _$StreamKeyCWProxyImpl(this._value);

  final StreamKey _value;

  @override
  StreamKey streamKey(String streamKey) => this(streamKey: streamKey);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `StreamKey(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// StreamKey(...).copyWith(id: 12, name: "My name")
  /// ````
  StreamKey call({Object? streamKey = const $CopyWithPlaceholder()}) {
    return StreamKey(
      streamKey: streamKey == const $CopyWithPlaceholder()
          ? _value.streamKey
          // ignore: cast_nullable_to_non_nullable
          : streamKey as String,
    );
  }
}

extension $StreamKeyCopyWith on StreamKey {
  /// Returns a callable class that can be used as follows: `instanceOfStreamKey.copyWith(...)` or like so:`instanceOfStreamKey.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$StreamKeyCWProxy get copyWith => _$StreamKeyCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StreamKey _$StreamKeyFromJson(Map<String, dynamic> json) =>
    $checkedCreate('StreamKey', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['stream_key']);
      final val = StreamKey(
        streamKey: $checkedConvert('stream_key', (v) => v as String),
      );
      return val;
    }, fieldKeyMap: const {'streamKey': 'stream_key'});

Map<String, dynamic> _$StreamKeyToJson(StreamKey instance) => <String, dynamic>{
  'stream_key': instance.streamKey,
};
