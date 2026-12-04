//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/quality_mode.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'update_channel_request.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class UpdateChannelRequest {
  /// Returns a new [UpdateChannelRequest] instance.
  UpdateChannelRequest({

     this.title,

     this.qualityMode,

     this.saveReplays,
  });

      /// New title. `null` or an empty string clears it (stored as null, so clients render the default title). The empty string exists because the generated Dart client cannot send an explicit null. 
  @JsonKey(
    
    name: r'title',
    required: false,
    includeIfNull: false,
  )


  final String? title;



  @JsonKey(
    
    name: r'quality_mode',
    required: false,
    includeIfNull: false,
  )


  final QualityMode? qualityMode;



      /// Record the next broadcasts as replays; applies at the next broadcast start.
  @JsonKey(
    
    name: r'save_replays',
    required: false,
    includeIfNull: false,
  )


  final bool? saveReplays;





    @override
    bool operator ==(Object other) => identical(this, other) || other is UpdateChannelRequest &&
      other.title == title &&
      other.qualityMode == qualityMode &&
      other.saveReplays == saveReplays;

    @override
    int get hashCode =>
        (title == null ? 0 : title.hashCode) +
        qualityMode.hashCode +
        saveReplays.hashCode;

  factory UpdateChannelRequest.fromJson(Map<String, dynamic> json) => _$UpdateChannelRequestFromJson(json);

  Map<String, dynamic> toJson() => _$UpdateChannelRequestToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

