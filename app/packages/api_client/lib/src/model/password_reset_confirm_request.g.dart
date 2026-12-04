// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'password_reset_confirm_request.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$PasswordResetConfirmRequestCWProxy {
  PasswordResetConfirmRequest token(String token);

  PasswordResetConfirmRequest password(String password);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `PasswordResetConfirmRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// PasswordResetConfirmRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  PasswordResetConfirmRequest call({String token, String password});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfPasswordResetConfirmRequest.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfPasswordResetConfirmRequest.copyWith.fieldName(...)`
class _$PasswordResetConfirmRequestCWProxyImpl
    implements _$PasswordResetConfirmRequestCWProxy {
  const _$PasswordResetConfirmRequestCWProxyImpl(this._value);

  final PasswordResetConfirmRequest _value;

  @override
  PasswordResetConfirmRequest token(String token) => this(token: token);

  @override
  PasswordResetConfirmRequest password(String password) =>
      this(password: password);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `PasswordResetConfirmRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// PasswordResetConfirmRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  PasswordResetConfirmRequest call({
    Object? token = const $CopyWithPlaceholder(),
    Object? password = const $CopyWithPlaceholder(),
  }) {
    return PasswordResetConfirmRequest(
      token: token == const $CopyWithPlaceholder()
          ? _value.token
          // ignore: cast_nullable_to_non_nullable
          : token as String,
      password: password == const $CopyWithPlaceholder()
          ? _value.password
          // ignore: cast_nullable_to_non_nullable
          : password as String,
    );
  }
}

extension $PasswordResetConfirmRequestCopyWith on PasswordResetConfirmRequest {
  /// Returns a callable class that can be used as follows: `instanceOfPasswordResetConfirmRequest.copyWith(...)` or like so:`instanceOfPasswordResetConfirmRequest.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$PasswordResetConfirmRequestCWProxy get copyWith =>
      _$PasswordResetConfirmRequestCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PasswordResetConfirmRequest _$PasswordResetConfirmRequestFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('PasswordResetConfirmRequest', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['token', 'password']);
  final val = PasswordResetConfirmRequest(
    token: $checkedConvert('token', (v) => v as String),
    password: $checkedConvert('password', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$PasswordResetConfirmRequestToJson(
  PasswordResetConfirmRequest instance,
) => <String, dynamic>{'token': instance.token, 'password': instance.password};
