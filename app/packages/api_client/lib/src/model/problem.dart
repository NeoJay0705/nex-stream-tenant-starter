//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/field_error.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'problem.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Problem {
  /// Returns a new [Problem] instance.
  Problem({

    required  this.type,

    required  this.title,

    required  this.status,

    required  this.detail,

    required  this.code,

     this.errors,
  });

      /// Problem type URI reference; `about:blank` when there is nothing more specific.
  @JsonKey(
    
    name: r'type',
    required: true,
    includeIfNull: false,
  )


  final String type;



  @JsonKey(
    
    name: r'title',
    required: true,
    includeIfNull: false,
  )


  final String title;



      /// HTTP status code.
  @JsonKey(
    
    name: r'status',
    required: true,
    includeIfNull: false,
  )


  final int status;



  @JsonKey(
    
    name: r'detail',
    required: true,
    includeIfNull: false,
  )


  final String detail;



      /// Machine-readable error code. - `validation_failed`: invalid request body or parameter (400). - `invalid_password`: the current password is wrong (400). - `token_invalid`: verification or reset token unknown, expired or used (400). - `unauthenticated`: missing or revoked session (401). - `invalid_credentials`: wrong email or password (401). - `email_not_verified`: creator routes before verification (403). - `suspended`: login of a suspended account (403). - `forbidden`: operator-only route (403). - `not_found`: unknown resource (404). - `handle_taken`, `email_taken`: sign-up conflict (409). - `channel_preparing`: stream-key routes while the channel is preparing (409). - `not_live`: end-broadcast when not live (409). - `rate_limited`: too many requests (429, with `Retry-After`). - `saas_unavailable`: the SaaS did not complete the action (503). The list is open: clients must handle an unknown code as a generic error of its HTTP status. 
  @JsonKey(
    
    name: r'code',
    required: true,
    includeIfNull: false,
  )


  final String code;



      /// Field errors, present for `validation_failed`.
  @JsonKey(
    
    name: r'errors',
    required: false,
    includeIfNull: false,
  )


  final List<FieldError>? errors;





    @override
    bool operator ==(Object other) => identical(this, other) || other is Problem &&
      other.type == type &&
      other.title == title &&
      other.status == status &&
      other.detail == detail &&
      other.code == code &&
      other.errors == errors;

    @override
    int get hashCode =>
        type.hashCode +
        title.hashCode +
        status.hashCode +
        detail.hashCode +
        code.hashCode +
        errors.hashCode;

  factory Problem.fromJson(Map<String, dynamic> json) => _$ProblemFromJson(json);

  Map<String, dynamic> toJson() => _$ProblemToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

