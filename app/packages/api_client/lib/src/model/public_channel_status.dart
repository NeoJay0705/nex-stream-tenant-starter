//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `disabled` means the unavailable page.
enum PublicChannelStatus {
  @JsonValue(r'offline')
  offline(r'offline'),
  @JsonValue(r'live')
  live(r'live'),
  @JsonValue(r'reconnecting')
  reconnecting(r'reconnecting'),
  @JsonValue(r'disabled')
  disabled(r'disabled');

  const PublicChannelStatus(this.value);

  final String value;

  @override
  String toString() => value;
}
