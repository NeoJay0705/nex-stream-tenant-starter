//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'signup_request.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class SignupRequest {
  /// Returns a new [SignupRequest] instance.
  SignupRequest({

    required  this.email,

    required  this.password,

    required  this.handle,

    required  this.displayName,

    required  this.locale,
  });

  @JsonKey(
    
    name: r'email',
    required: true,
    includeIfNull: false,
  )


  final String email;



  @JsonKey(
    
    name: r'password',
    required: true,
    includeIfNull: false,
  )


  final String password;



      /// Lowercased by the server, then must match `^[a-z0-9_]{3,20}$` and be unique.
  @JsonKey(
    
    name: r'handle',
    required: true,
    includeIfNull: false,
  )


  final String handle;



  @JsonKey(
    
    name: r'display_name',
    required: true,
    includeIfNull: false,
  )


  final String displayName;



      /// UI language, for example `zh-TW` or `en`.
  @JsonKey(
    
    name: r'locale',
    required: true,
    includeIfNull: false,
  )


  final String locale;





    @override
    bool operator ==(Object other) => identical(this, other) || other is SignupRequest &&
      other.email == email &&
      other.password == password &&
      other.handle == handle &&
      other.displayName == displayName &&
      other.locale == locale;

    @override
    int get hashCode =>
        email.hashCode +
        password.hashCode +
        handle.hashCode +
        displayName.hashCode +
        locale.hashCode;

  factory SignupRequest.fromJson(Map<String, dynamic> json) => _$SignupRequestFromJson(json);

  Map<String, dynamic> toJson() => _$SignupRequestToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

