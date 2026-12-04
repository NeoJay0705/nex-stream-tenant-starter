//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

enum CreatorChannelStatus {
  @JsonValue(r'preparing')
  preparing(r'preparing'),
  @JsonValue(r'offline')
  offline(r'offline'),
  @JsonValue(r'live')
  live(r'live'),
  @JsonValue(r'reconnecting')
  reconnecting(r'reconnecting'),
  @JsonValue(r'disabled')
  disabled(r'disabled');

  const CreatorChannelStatus(this.value);

  final String value;

  @override
  String toString() => value;
}
