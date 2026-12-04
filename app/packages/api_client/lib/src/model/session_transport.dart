//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:json_annotation/json_annotation.dart';

/// `cookie` for web (session in the `sid` cookie); `token` for the app (session token in the response). 
enum SessionTransport {
  @JsonValue(r'cookie')
  cookie(r'cookie'),
  @JsonValue(r'token')
  token(r'token');

  const SessionTransport(this.value);

  final String value;

  @override
  String toString() => value;
}
