//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'stream_key.g.dart';


@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class StreamKey {
  /// Returns a new [StreamKey] instance.
  StreamKey({

    required  this.streamKey,
  });

  @JsonKey(
    
    name: r'stream_key',
    required: true,
    includeIfNull: false,
  )


  final String streamKey;





    @override
    bool operator ==(Object other) => identical(this, other) || other is StreamKey &&
      other.streamKey == streamKey;

    @override
    int get hashCode =>
        streamKey.hashCode;

  factory StreamKey.fromJson(Map<String, dynamic> json) => _$StreamKeyFromJson(json);

  Map<String, dynamic> toJson() => _$StreamKeyToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }

}

