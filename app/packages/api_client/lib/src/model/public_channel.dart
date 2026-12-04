//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:api_client/src/model/public_channel_status.dart';
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'public_channel.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class PublicChannel {
  /// Returns a new [PublicChannel] instance.
  PublicChannel({

    required  this.handle,

    required  this.displayName,

    required  this.title,

    required  this.coverUrl,

    required  this.status,

    required  this.viewerCount,

    required  this.playbackUrl,

    required  this.rewind,
  });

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



      /// Null means the client renders the localized default \"<display name>'s live\".
  @JsonKey(
    
    name: r'title',
    required: true,
    includeIfNull: true,
  )


  final String? title;



      /// Null means the client renders the generated cover.
  @JsonKey(
    
    name: r'cover_url',
    required: true,
    includeIfNull: true,
  )


  final String? coverUrl;



  @JsonKey(
    
    name: r'status',
    required: true,
    includeIfNull: false,
  )


  final PublicChannelStatus status;



          // minimum: 0
  @JsonKey(
    
    name: r'viewer_count',
    required: true,
    includeIfNull: false,
  )


  final int viewerCount;



      /// HLS playlist URL; null when there is nothing to play.
  @JsonKey(
    
    name: r'playback_url',
    required: true,
    includeIfNull: true,
  )


  final String? playbackUrl;



      /// True while the current broadcast is recorded and the playlist is a sliding-window DVR (the web player may then offer rewind). False otherwise, including when the mock plays an external HLS URL. 
  @JsonKey(
    
    name: r'rewind',
    required: true,
    includeIfNull: false,
  )


  final bool rewind;





    @override
    bool operator ==(Object other) => identical(this, other) || other is PublicChannel &&
      other.handle == handle &&
      other.displayName == displayName &&
      other.title == title &&
      other.coverUrl == coverUrl &&
      other.status == status &&
      other.viewerCount == viewerCount &&
      other.playbackUrl == playbackUrl &&
      other.rewind == rewind;

    @override
    int get hashCode =>
        handle.hashCode +
        displayName.hashCode +
        (title == null ? 0 : title.hashCode) +
        (coverUrl == null ? 0 : coverUrl.hashCode) +
        status.hashCode +
        viewerCount.hashCode +
        (playbackUrl == null ? 0 : playbackUrl.hashCode) +
        rewind.hashCode;

  factory PublicChannel.fromJson(Map<String, dynamic> json) => _$PublicChannelFromJson(json);

  Map<String, dynamic> toJson() => _$PublicChannelToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

