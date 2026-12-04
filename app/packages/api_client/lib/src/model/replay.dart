//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/replay_state.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'replay.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Replay {
  /// Returns a new [Replay] instance.
  Replay({

    required  this.id,

    required  this.handle,

    required  this.displayName,

    required  this.title,

    required  this.startedAt,

    required  this.durationSecs,

    required  this.state,

    required  this.playbackUrl,

    required  this.chatReplayUrl,
  });

  @JsonKey(
    
    name: r'id',
    required: true,
    includeIfNull: false,
  )


  final String id;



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



      /// The channel title at broadcast start (snapshot); null means the client renders the localized default title. Cards use the channel's current cover (`PublicChannel.cover_url`) or the generated one. 
  @JsonKey(
    
    name: r'title',
    required: true,
    includeIfNull: true,
  )


  final String? title;



      /// Start of the broadcast.
  @JsonKey(
    
    name: r'started_at',
    required: true,
    includeIfNull: false,
  )


  final DateTime startedAt;



      /// Length of the VOD in seconds.
          // minimum: 0
  @JsonKey(
    
    name: r'duration_secs',
    required: true,
    includeIfNull: false,
  )


  final int durationSecs;



  @JsonKey(
    
    name: r'state',
    required: true,
    includeIfNull: false,
  )


  final ReplayState state;



      /// VOD HLS playlist URL; null unless `state` is `ready`.
  @JsonKey(
    
    name: r'playback_url',
    required: true,
    includeIfNull: true,
  )


  final String? playbackUrl;



      /// Chat replay URL (`chat-protocol.md`, \"Chat replay\"); null unless `state` is `ready`. A path relative to the API origin. 
  @JsonKey(
    
    name: r'chat_replay_url',
    required: true,
    includeIfNull: true,
  )


  final String? chatReplayUrl;





    @override
    bool operator ==(Object other) => identical(this, other) || other is Replay &&
      other.id == id &&
      other.handle == handle &&
      other.displayName == displayName &&
      other.title == title &&
      other.startedAt == startedAt &&
      other.durationSecs == durationSecs &&
      other.state == state &&
      other.playbackUrl == playbackUrl &&
      other.chatReplayUrl == chatReplayUrl;

    @override
    int get hashCode =>
        id.hashCode +
        handle.hashCode +
        displayName.hashCode +
        (title == null ? 0 : title.hashCode) +
        startedAt.hashCode +
        durationSecs.hashCode +
        state.hashCode +
        (playbackUrl == null ? 0 : playbackUrl.hashCode) +
        (chatReplayUrl == null ? 0 : chatReplayUrl.hashCode);

  factory Replay.fromJson(Map<String, dynamic> json) => _$ReplayFromJson(json);

  Map<String, dynamic> toJson() => _$ReplayToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

