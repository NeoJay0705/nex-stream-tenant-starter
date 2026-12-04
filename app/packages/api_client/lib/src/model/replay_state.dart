//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `processing` right after the broadcast ended, `ready` when playable, `failed` when processing failed. 
enum ReplayState {
  @JsonValue(r'processing')
  processing(r'processing'),
  @JsonValue(r'ready')
  ready(r'ready'),
  @JsonValue(r'failed')
  failed(r'failed');

  const ReplayState(this.value);

  final String value;

  @override
  String toString() => value;
}
