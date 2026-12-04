//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'heartbeat_request.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class HeartbeatRequest {
  /// Returns a new [HeartbeatRequest] instance.
  HeartbeatRequest({

    required  this.viewerId,
  });

      /// Random UUID per browser profile or app install.
  @JsonKey(
    
    name: r'viewer_id',
    required: true,
    includeIfNull: false,
  )


  final String viewerId;





    @override
    bool operator ==(Object other) => identical(this, other) || other is HeartbeatRequest &&
      other.viewerId == viewerId;

    @override
    int get hashCode =>
        viewerId.hashCode;

  factory HeartbeatRequest.fromJson(Map<String, dynamic> json) => _$HeartbeatRequestFromJson(json);

  Map<String, dynamic> toJson() => _$HeartbeatRequestToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

