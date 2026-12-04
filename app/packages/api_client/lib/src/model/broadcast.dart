//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/broadcast_state.dart';
import 'package:api_client/src/model/broadcast_replay.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'broadcast.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Broadcast {
  /// Returns a new [Broadcast] instance.
  Broadcast({

    required  this.startedAt,

    required  this.endedAt,

    required  this.state,

    required  this.replay,
  });

  @JsonKey(
    
    name: r'started_at',
    required: true,
    includeIfNull: false,
  )


  final DateTime startedAt;



  @JsonKey(
    
    name: r'ended_at',
    required: true,
    includeIfNull: true,
  )


  final DateTime? endedAt;



  @JsonKey(
    
    name: r'state',
    required: true,
    includeIfNull: false,
  )


  final BroadcastState state;



  @JsonKey(
    
    name: r'replay',
    required: true,
    includeIfNull: true,
  )


  final BroadcastReplay? replay;





    @override
    bool operator ==(Object other) => identical(this, other) || other is Broadcast &&
      other.startedAt == startedAt &&
      other.endedAt == endedAt &&
      other.state == state &&
      other.replay == replay;

    @override
    int get hashCode =>
        startedAt.hashCode +
        (endedAt == null ? 0 : endedAt.hashCode) +
        state.hashCode +
        (replay == null ? 0 : replay.hashCode);

  factory Broadcast.fromJson(Map<String, dynamic> json) => _$BroadcastFromJson(json);

  Map<String, dynamic> toJson() => _$BroadcastToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

