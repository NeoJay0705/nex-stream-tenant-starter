//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'features.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Features {
  /// Returns a new [Features] instance.
  Features({

    required  this.replaysAndChat,
  });

      /// True when replays, rewind, live chat, chat moderation and chat replay are available. When false, their routes answer 404 `not_found` and clients hide them. 
  @JsonKey(
    
    name: r'replays_and_chat',
    required: true,
    includeIfNull: false,
  )


  final bool replaysAndChat;





    @override
    bool operator ==(Object other) => identical(this, other) || other is Features &&
      other.replaysAndChat == replaysAndChat;

    @override
    int get hashCode =>
        replaysAndChat.hashCode;

  factory Features.fromJson(Map<String, dynamic> json) => _$FeaturesFromJson(json);

  Map<String, dynamic> toJson() => _$FeaturesToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

