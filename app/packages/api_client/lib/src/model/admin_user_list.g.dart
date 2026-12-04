// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_user_list.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$AdminUserListCWProxy {
  AdminUserList data(List<AdminUser> data);

  AdminUserList nextCursor(String? nextCursor);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `AdminUserList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// AdminUserList(...).copyWith(id: 12, name: "My name")
  /// ````
  AdminUserList call({List<AdminUser> data, String? nextCursor});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfAdminUserList.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfAdminUserList.copyWith.fieldName(...)`
class _$AdminUserListCWProxyImpl implements _$AdminUserListCWProxy {
  const _$AdminUserListCWProxyImpl(this._value);

  final AdminUserList _value;

  @override
  AdminUserList data(List<AdminUser> data) => this(data: data);

  @override
  AdminUserList nextCursor(String? nextCursor) => this(nextCursor: nextCursor);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `AdminUserList(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// AdminUserList(...).copyWith(id: 12, name: "My name")
  /// ````
  AdminUserList call({
    Object? data = const $CopyWithPlaceholder(),
    Object? nextCursor = const $CopyWithPlaceholder(),
  }) {
    return AdminUserList(
      data: data == const $CopyWithPlaceholder()
          ? _value.data
          // ignore: cast_nullable_to_non_nullable
          : data as List<AdminUser>,
      nextCursor: nextCursor == const $CopyWithPlaceholder()
          ? _value.nextCursor
          // ignore: cast_nullable_to_non_nullable
          : nextCursor as String?,
    );
  }
}

extension $AdminUserListCopyWith on AdminUserList {
  /// Returns a callable class that can be used as follows: `instanceOfAdminUserList.copyWith(...)` or like so:`instanceOfAdminUserList.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$AdminUserListCWProxy get copyWith => _$AdminUserListCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AdminUserList _$AdminUserListFromJson(Map<String, dynamic> json) =>
    $checkedCreate('AdminUserList', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['data', 'next_cursor']);
      final val = AdminUserList(
        data: $checkedConvert(
          'data',
          (v) => (v as List<dynamic>)
              .map((e) => AdminUser.fromJson(e as Map<String, dynamic>))
              .toList(),
        ),
        nextCursor: $checkedConvert('next_cursor', (v) => v as String?),
      );
      return val;
    }, fieldKeyMap: const {'nextCursor': 'next_cursor'});

Map<String, dynamic> _$AdminUserListToJson(AdminUserList instance) =>
    <String, dynamic>{
      'data': instance.data.map((e) => e.toJson()).toList(),
      'next_cursor': instance.nextCursor,
    };
