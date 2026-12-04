// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'heartbeat_request.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$HeartbeatRequestCWProxy {
  HeartbeatRequest viewerId(String viewerId);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `HeartbeatRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// HeartbeatRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  HeartbeatRequest call({String viewerId});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfHeartbeatRequest.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfHeartbeatRequest.copyWith.fieldName(...)`
class _$HeartbeatRequestCWProxyImpl implements _$HeartbeatRequestCWProxy {
  const _$HeartbeatRequestCWProxyImpl(this._value);

  final HeartbeatRequest _value;

  @override
  HeartbeatRequest viewerId(String viewerId) => this(viewerId: viewerId);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `HeartbeatRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// HeartbeatRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  HeartbeatRequest call({Object? viewerId = const $CopyWithPlaceholder()}) {
    return HeartbeatRequest(
      viewerId: viewerId == const $CopyWithPlaceholder()
          ? _value.viewerId
          // ignore: cast_nullable_to_non_nullable
          : viewerId as String,
    );
  }
}

extension $HeartbeatRequestCopyWith on HeartbeatRequest {
  /// Returns a callable class that can be used as follows: `instanceOfHeartbeatRequest.copyWith(...)` or like so:`instanceOfHeartbeatRequest.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$HeartbeatRequestCWProxy get copyWith => _$HeartbeatRequestCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HeartbeatRequest _$HeartbeatRequestFromJson(Map<String, dynamic> json) =>
    $checkedCreate('HeartbeatRequest', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['viewer_id']);
      final val = HeartbeatRequest(
        viewerId: $checkedConvert('viewer_id', (v) => v as String),
      );
      return val;
    }, fieldKeyMap: const {'viewerId': 'viewer_id'});

Map<String, dynamic> _$HeartbeatRequestToJson(HeartbeatRequest instance) =>
    <String, dynamic>{'viewer_id': instance.viewerId};
