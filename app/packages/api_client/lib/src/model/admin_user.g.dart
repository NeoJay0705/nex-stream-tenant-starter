// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_user.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$AdminUserCWProxy {
  AdminUser id(String id);

  AdminUser email(String email);

  AdminUser emailVerified(bool emailVerified);

  AdminUser handle(String? handle);

  AdminUser displayName(String displayName);

  AdminUser role(Role role);

  AdminUser suspended(bool suspended);

  AdminUser channelDisabled(bool? channelDisabled);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `AdminUser(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// AdminUser(...).copyWith(id: 12, name: "My name")
  /// ````
  AdminUser call({
    String id,
    String email,
    bool emailVerified,
    String? handle,
    String displayName,
    Role role,
    bool suspended,
    bool? channelDisabled,
  });
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfAdminUser.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfAdminUser.copyWith.fieldName(...)`
class _$AdminUserCWProxyImpl implements _$AdminUserCWProxy {
  const _$AdminUserCWProxyImpl(this._value);

  final AdminUser _value;

  @override
  AdminUser id(String id) => this(id: id);

  @override
  AdminUser email(String email) => this(email: email);

  @override
  AdminUser emailVerified(bool emailVerified) =>
      this(emailVerified: emailVerified);

  @override
  AdminUser handle(String? handle) => this(handle: handle);

  @override
  AdminUser displayName(String displayName) => this(displayName: displayName);

  @override
  AdminUser role(Role role) => this(role: role);

  @override
  AdminUser suspended(bool suspended) => this(suspended: suspended);

  @override
  AdminUser channelDisabled(bool? channelDisabled) =>
      this(channelDisabled: channelDisabled);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `AdminUser(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// AdminUser(...).copyWith(id: 12, name: "My name")
  /// ````
  AdminUser call({
    Object? id = const $CopyWithPlaceholder(),
    Object? email = const $CopyWithPlaceholder(),
    Object? emailVerified = const $CopyWithPlaceholder(),
    Object? handle = const $CopyWithPlaceholder(),
    Object? displayName = const $CopyWithPlaceholder(),
    Object? role = const $CopyWithPlaceholder(),
    Object? suspended = const $CopyWithPlaceholder(),
    Object? channelDisabled = const $CopyWithPlaceholder(),
  }) {
    return AdminUser(
      id: id == const $CopyWithPlaceholder()
          ? _value.id
          // ignore: cast_nullable_to_non_nullable
          : id as String,
      email: email == const $CopyWithPlaceholder()
          ? _value.email
          // ignore: cast_nullable_to_non_nullable
          : email as String,
      emailVerified: emailVerified == const $CopyWithPlaceholder()
          ? _value.emailVerified
          // ignore: cast_nullable_to_non_nullable
          : emailVerified as bool,
      handle: handle == const $CopyWithPlaceholder()
          ? _value.handle
          // ignore: cast_nullable_to_non_nullable
          : handle as String?,
      displayName: displayName == const $CopyWithPlaceholder()
          ? _value.displayName
          // ignore: cast_nullable_to_non_nullable
          : displayName as String,
      role: role == const $CopyWithPlaceholder()
          ? _value.role
          // ignore: cast_nullable_to_non_nullable
          : role as Role,
      suspended: suspended == const $CopyWithPlaceholder()
          ? _value.suspended
          // ignore: cast_nullable_to_non_nullable
          : suspended as bool,
      channelDisabled: channelDisabled == const $CopyWithPlaceholder()
          ? _value.channelDisabled
          // ignore: cast_nullable_to_non_nullable
          : channelDisabled as bool?,
    );
  }
}

extension $AdminUserCopyWith on AdminUser {
  /// Returns a callable class that can be used as follows: `instanceOfAdminUser.copyWith(...)` or like so:`instanceOfAdminUser.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$AdminUserCWProxy get copyWith => _$AdminUserCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AdminUser _$AdminUserFromJson(Map<String, dynamic> json) => $checkedCreate(
  'AdminUser',
  json,
  ($checkedConvert) {
    $checkKeys(
      json,
      requiredKeys: const [
        'id',
        'email',
        'email_verified',
        'handle',
        'display_name',
        'role',
        'suspended',
        'channel_disabled',
      ],
    );
    final val = AdminUser(
      id: $checkedConvert('id', (v) => v as String),
      email: $checkedConvert('email', (v) => v as String),
      emailVerified: $checkedConvert('email_verified', (v) => v as bool),
      handle: $checkedConvert('handle', (v) => v as String?),
      displayName: $checkedConvert('display_name', (v) => v as String),
      role: $checkedConvert('role', (v) => $enumDecode(_$RoleEnumMap, v)),
      suspended: $checkedConvert('suspended', (v) => v as bool),
      channelDisabled: $checkedConvert('channel_disabled', (v) => v as bool?),
    );
    return val;
  },
  fieldKeyMap: const {
    'emailVerified': 'email_verified',
    'displayName': 'display_name',
    'channelDisabled': 'channel_disabled',
  },
);

Map<String, dynamic> _$AdminUserToJson(AdminUser instance) => <String, dynamic>{
  'id': instance.id,
  'email': instance.email,
  'email_verified': instance.emailVerified,
  'handle': instance.handle,
  'display_name': instance.displayName,
  'role': _$RoleEnumMap[instance.role]!,
  'suspended': instance.suspended,
  'channel_disabled': instance.channelDisabled,
};

const _$RoleEnumMap = {Role.user: 'user', Role.operator_: 'operator'};
