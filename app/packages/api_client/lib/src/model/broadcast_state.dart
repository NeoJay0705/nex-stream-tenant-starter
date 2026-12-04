//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum BroadcastState {
  @JsonValue(r'live')
  live(r'live'),
  @JsonValue(r'interrupted')
  interrupted(r'interrupted'),
  @JsonValue(r'ended')
  ended(r'ended');

  const BroadcastState(this.value);

  final String value;

  @override
  String toString() => value;
}
