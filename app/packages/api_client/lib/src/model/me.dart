//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/role.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'me.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Me {
  /// Returns a new [Me] instance.
  Me({

    required  this.id,

    required  this.email,

    required  this.emailVerified,

    required  this.handle,

    required  this.displayName,

    required  this.locale,

    required  this.role,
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



      /// Null for operators.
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
    
    name: r'locale',
    required: true,
    includeIfNull: false,
  )


  final String locale;



  @JsonKey(
    
    name: r'role',
    required: true,
    includeIfNull: false,
  )


  final Role role;





    @override
    bool operator ==(Object other) => identical(this, other) || other is Me &&
      other.id == id &&
      other.email == email &&
      other.emailVerified == emailVerified &&
      other.handle == handle &&
      other.displayName == displayName &&
      other.locale == locale &&
      other.role == role;

    @override
    int get hashCode =>
        id.hashCode +
        email.hashCode +
        emailVerified.hashCode +
        (handle == null ? 0 : handle.hashCode) +
        displayName.hashCode +
        locale.hashCode +
        role.hashCode;

  factory Me.fromJson(Map<String, dynamic> json) => _$MeFromJson(json);

  Map<String, dynamic> toJson() => _$MeToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

