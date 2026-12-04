//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'chat_token.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ChatToken {
  /// Returns a new [ChatToken] instance.
  ChatToken({

    required  this.wsUrl,

    required  this.token,
  });

      /// Chat WebSocket path relative to the API origin (for example `/chat/ws`). Not under `/v1`.
  @JsonKey(
    
    name: r'ws_url',
    required: true,
    includeIfNull: false,
  )


  final String wsUrl;



      /// Opaque, valid 5 minutes. Sent in the first `auth` frame.
  @JsonKey(
    
    name: r'token',
    required: true,
    includeIfNull: false,
  )


  final String token;





    @override
    bool operator ==(Object other) => identical(this, other) || other is ChatToken &&
      other.wsUrl == wsUrl &&
      other.token == token;

    @override
    int get hashCode =>
        wsUrl.hashCode +
        token.hashCode;

  factory ChatToken.fromJson(Map<String, dynamic> json) => _$ChatTokenFromJson(json);

  Map<String, dynamic> toJson() => _$ChatTokenToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

