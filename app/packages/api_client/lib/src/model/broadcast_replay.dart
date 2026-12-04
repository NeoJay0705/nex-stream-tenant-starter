//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/replay_state.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'broadcast_replay.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class BroadcastReplay {
  /// Returns a new [BroadcastReplay] instance.
  BroadcastReplay({

    required  this.id,

    required  this.state,
  });

  @JsonKey(
    
    name: r'id',
    required: true,
    includeIfNull: false,
  )


  final String id;



  @JsonKey(
    
    name: r'state',
    required: true,
    includeIfNull: false,
  )


  final ReplayState state;





    @override
    bool operator ==(Object other) => identical(this, other) || other is BroadcastReplay &&
      other.id == id &&
      other.state == state;

    @override
    int get hashCode =>
        id.hashCode +
        state.hashCode;

  factory BroadcastReplay.fromJson(Map<String, dynamic> json) => _$BroadcastReplayFromJson(json);

  Map<String, dynamic> toJson() => _$BroadcastReplayToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

