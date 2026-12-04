import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app.dart';
import 'core/key_value_store.dart';
import 'core/locale.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final store = SecureKeyValueStore();
  Locale? saved;
  try {
    saved = await loadSavedLocale(store);
  } on Object {
    // Unreadable storage: follow the device locale.
  }
  runApp(
    ProviderScope(
      retry: (_, _) => null,
      overrides: [
        keyValueStoreProvider.overrideWithValue(store),
        initialLocalePreferenceProvider.overrideWithValue(saved),
      ],
      child: const NexliveApp(),
    ),
  );
}
