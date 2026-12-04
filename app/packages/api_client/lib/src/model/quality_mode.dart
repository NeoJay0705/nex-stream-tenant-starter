//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `source_only` accepts only H.264 + AAC (default); `abr` is multi-quality and may be unavailable in non-production. 
enum QualityMode {
  @JsonValue(r'source_only')
  sourceOnly(r'source_only'),
  @JsonValue(r'abr')
  abr(r'abr');

  const QualityMode(this.value);

  final String value;

  @override
  String toString() => value;
}
