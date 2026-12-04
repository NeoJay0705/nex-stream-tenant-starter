import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Wall clock, replaceable in tests and screenshots.
final clockProvider = Provider<DateTime Function()>((ref) => DateTime.now);
