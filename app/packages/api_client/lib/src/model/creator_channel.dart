//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/broadcast.dart';
import 'package:api_client/src/model/quality_mode.dart';
import 'package:api_client/src/model/creator_channel_status.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'creator_channel.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class CreatorChannel {
  /// Returns a new [CreatorChannel] instance.
  CreatorChannel({

    required  this.status,

    required  this.title,

    required  this.coverUrl,

    required  this.qualityMode,

    required  this.saveReplays,

    required  this.serverUrl,

    required  this.serverUrlChanged,

    required  this.currentBroadcastStartedAt,

    required  this.recentBroadcasts,
  });

  @JsonKey(
    
    name: r'status',
    required: true,
    includeIfNull: false,
  )


  final CreatorChannelStatus status;



  @JsonKey(
    
    name: r'title',
    required: true,
    includeIfNull: true,
  )


  final String? title;



  @JsonKey(
    
    name: r'cover_url',
    required: true,
    includeIfNull: true,
  )


  final String? coverUrl;



  @JsonKey(
    
    name: r'quality_mode',
    required: true,
    includeIfNull: false,
  )


  final QualityMode qualityMode;



      /// Record the next broadcasts as replays. Default `true`; a change applies at the next broadcast start.
  @JsonKey(
    
    name: r'save_replays',
    required: true,
    includeIfNull: false,
  )


  final bool saveReplays;



      /// Ingest Server URL for the encoder; null while `preparing`.
  @JsonKey(
    
    name: r'server_url',
    required: true,
    includeIfNull: true,
  )


  final String? serverUrl;



      /// True after a quality mode change until the next broadcast starts.
  @JsonKey(
    
    name: r'server_url_changed',
    required: true,
    includeIfNull: false,
  )


  final bool serverUrlChanged;



  @JsonKey(
    
    name: r'current_broadcast_started_at',
    required: true,
    includeIfNull: true,
  )


  final DateTime? currentBroadcastStartedAt;



      /// Newest first.
  @JsonKey(
    
    name: r'recent_broadcasts',
    required: true,
    includeIfNull: false,
  )


  final List<Broadcast> recentBroadcasts;





    @override
    bool operator ==(Object other) => identical(this, other) || other is CreatorChannel &&
      other.status == status &&
      other.title == title &&
      other.coverUrl == coverUrl &&
      other.qualityMode == qualityMode &&
      other.saveReplays == saveReplays &&
      other.serverUrl == serverUrl &&
      other.serverUrlChanged == serverUrlChanged &&
      other.currentBroadcastStartedAt == currentBroadcastStartedAt &&
      other.recentBroadcasts == recentBroadcasts;

    @override
    int get hashCode =>
        status.hashCode +
        (title == null ? 0 : title.hashCode) +
        (coverUrl == null ? 0 : coverUrl.hashCode) +
        qualityMode.hashCode +
        saveReplays.hashCode +
        (serverUrl == null ? 0 : serverUrl.hashCode) +
        serverUrlChanged.hashCode +
        (currentBroadcastStartedAt == null ? 0 : currentBroadcastStartedAt.hashCode) +
        recentBroadcasts.hashCode;

  factory CreatorChannel.fromJson(Map<String, dynamic> json) => _$CreatorChannelFromJson(json);

  Map<String, dynamic> toJson() => _$CreatorChannelToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

