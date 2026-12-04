// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'delete_account_request.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$DeleteAccountRequestCWProxy {
  DeleteAccountRequest password(String password);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `DeleteAccountRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// DeleteAccountRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  DeleteAccountRequest call({String password});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfDeleteAccountRequest.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfDeleteAccountRequest.copyWith.fieldName(...)`
class _$DeleteAccountRequestCWProxyImpl
    implements _$DeleteAccountRequestCWProxy {
  const _$DeleteAccountRequestCWProxyImpl(this._value);

  final DeleteAccountRequest _value;

  @override
  DeleteAccountRequest password(String password) => this(password: password);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `DeleteAccountRequest(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// DeleteAccountRequest(...).copyWith(id: 12, name: "My name")
  /// ````
  DeleteAccountRequest call({Object? password = const $CopyWithPlaceholder()}) {
    return DeleteAccountRequest(
      password: password == const $CopyWithPlaceholder()
          ? _value.password
          // ignore: cast_nullable_to_non_nullable
          : password as String,
    );
  }
}

extension $DeleteAccountRequestCopyWith on DeleteAccountRequest {
  /// Returns a callable class that can be used as follows: `instanceOfDeleteAccountRequest.copyWith(...)` or like so:`instanceOfDeleteAccountRequest.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$DeleteAccountRequestCWProxy get copyWith =>
      _$DeleteAccountRequestCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeleteAccountRequest _$DeleteAccountRequestFromJson(
  Map<String, dynamic> json,
) => $checkedCreate('DeleteAccountRequest', json, ($checkedConvert) {
  $checkKeys(json, requiredKeys: const ['password']);
  final val = DeleteAccountRequest(
    password: $checkedConvert('password', (v) => v as String),
  );
  return val;
});

Map<String, dynamic> _$DeleteAccountRequestToJson(
  DeleteAccountRequest instance,
) => <String, dynamic>{'password': instance.password};
