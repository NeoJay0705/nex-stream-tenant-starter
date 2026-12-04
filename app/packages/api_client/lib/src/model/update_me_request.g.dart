// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_me_request.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$UpdateMeRequestCWProxy {
  UpdateMeRequest displayName(String? displayName);

  UpdateMeRequest locale(String? locale);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `UpdateMeRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// UpdateMeRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  UpdateMeRequest call({String? displayName, String? locale});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfUpdateMeRequest.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfUpdateMeRequest.copyWith.fieldName(...)`
class _$UpdateMeRequestCWProxyImpl implements _$UpdateMeRequestCWProxy {
  const _$UpdateMeRequestCWProxyImpl(this._value);

  final UpdateMeRequest _value;

  @override
  UpdateMeRequest displayName(String? displayName) =>
      this(displayName: displayName);

  @override
  UpdateMeRequest locale(String? locale) => this(locale: locale);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `UpdateMeRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// UpdateMeRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  UpdateMeRequest call({
    Object? displayName = const $CopyWithPlaceholder(),
    Object? locale = const $CopyWithPlaceholder(),
  }) {
    return UpdateMeRequest(
      displayName: displayName == const $CopyWithPlaceholder()
          ? _value.displayName
          // ignore: cast_nullable_to_non_nullable
          : displayName as String?,
      locale: locale == const $CopyWithPlaceholder()
          ? _value.locale
          // ignore: cast_nullable_to_non_nullable
          : locale as String?,
    );
  }
}

extension $UpdateMeRequestCopyWith on UpdateMeRequest {
  /// Returns a callable class that can be used as follows: `instanceOfUpdateMeRequest.copyWith(...)` or like so:`instanceOfUpdateMeRequest.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$UpdateMeRequestCWProxy get copyWith => _$UpdateMeRequestCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateMeRequest _$UpdateMeRequestFromJson(Map<String, dynamic> json) =>
    $checkedCreate('UpdateMeRequest', json, ($checkedConvert) {
      final val = UpdateMeRequest(
        displayName: $checkedConvert('display_name', (v) => v as String?),
        locale: $checkedConvert('locale', (v) => v as String?),
      );
      return val;
    }, fieldKeyMap: const {'displayName': 'display_name'});

Map<String, dynamic> _$UpdateMeRequestToJson(UpdateMeRequest instance) =>
    <String, dynamic>{
      'display_name': ?instance.displayName,
      'locale': ?instance.locale,
    };
