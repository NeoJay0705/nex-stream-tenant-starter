import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../key_value_store.dart';

/// A random version 4 UUID.
String generateUuidV4([Random? random]) {
  final r = random ?? Random.secure();
  final b = List<int>.generate(16, (_) => r.nextInt(256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  final h = b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
}

/// D9: one random UUID per install, created on first use and kept in the store.
/// If the store cannot be used the id is still valid for this run.
final viewerIdProvider = FutureProvider<String>((ref) async {
  final store = ref.watch(keyValueStoreProvider);
  try {
    final saved = await store.read(StoreKeys.viewerId);
    if (saved != null && saved.isNotEmpty) return saved;
  } on Object {
    // unreadable: fall through to a fresh id
  }
  final id = generateUuidV4();
  try {
    await store.write(StoreKeys.viewerId, id);
  } on Object {
    // not persisted: valid for this run only
  }
  return id;
});
