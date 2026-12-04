//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/role.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'admin_user.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class AdminUser {
  /// Returns a new [AdminUser] instance.
  AdminUser({

    required  this.id,

    required  this.email,

    required  this.emailVerified,

    required  this.handle,

    required  this.displayName,

    required  this.role,

    required  this.suspended,

    required  this.channelDisabled,
  });

  @JsonKey(
    
    name: r'id',
    required: true,
    includeIfNull: false,
  )


  final String id;



  @JsonKey(
    
    name: r'email',
    required: true,
    includeIfNull: false,
  )


  final String email;



  @JsonKey(
    
    name: r'email_verified',
    required: true,
    includeIfNull: false,
  )


  final bool emailVerified;



  @JsonKey(
    
    name: r'handle',
    required: true,
    includeIfNull: true,
  )


  final String? handle;



  @JsonKey(
    
    name: r'display_name',
    required: true,
    includeIfNull: false,
  )


  final String displayName;



  @JsonKey(
    
    name: r'role',
    required: true,
    includeIfNull: false,
  )


  final Role role;



  @JsonKey(
    
    name: r'suspended',
    required: true,
    includeIfNull: false,
  )


  final bool suspended;



      /// The channel's own `disabled` flag; null when the user has no channel. The channel is effectively disabled when this or `suspended` is true. 
  @JsonKey(
    
    name: r'channel_disabled',
    required: true,
    includeIfNull: true,
  )


  final bool? channelDisabled;





    @override
    bool operator ==(Object other) => identical(this, other) || other is AdminUser &&
      other.id == id &&
      other.email == email &&
      other.emailVerified == emailVerified &&
      other.handle == handle &&
      other.displayName == displayName &&
      other.role == role &&
      other.suspended == suspended &&
      other.channelDisabled == channelDisabled;

    @override
    int get hashCode =>
        id.hashCode +
        email.hashCode +
        emailVerified.hashCode +
        (handle == null ? 0 : handle.hashCode) +
        displayName.hashCode +
        role.hashCode +
        suspended.hashCode +
        (channelDisabled == null ? 0 : channelDisabled.hashCode);

  factory AdminUser.fromJson(Map<String, dynamic> json) => _$AdminUserFromJson(json);

  Map<String, dynamic> toJson() => _$AdminUserToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

