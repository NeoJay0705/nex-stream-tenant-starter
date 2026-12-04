//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'chat_ban.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class ChatBan {
  /// Returns a new [ChatBan] instance.
  ChatBan({

    required  this.userId,

    required  this.displayName,

    required  this.bannedAt,
  });

  @JsonKey(
    
    name: r'user_id',
    required: true,
    includeIfNull: false,
  )


  final String userId;



  @JsonKey(
    
    name: r'display_name',
    required: true,
    includeIfNull: false,
  )


  final String displayName;



  @JsonKey(
    
    name: r'banned_at',
    required: true,
    includeIfNull: false,
  )


  final DateTime bannedAt;





    @override
    bool operator ==(Object other) => identical(this, other) || other is ChatBan &&
      other.userId == userId &&
      other.displayName == displayName &&
      other.bannedAt == bannedAt;

    @override
    int get hashCode =>
        userId.hashCode +
        displayName.hashCode +
        bannedAt.hashCode;

  factory ChatBan.fromJson(Map<String, dynamic> json) => _$ChatBanFromJson(json);

  Map<String, dynamic> toJson() => _$ChatBanToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

