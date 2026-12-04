import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:nexlive/core/config.dart';
import 'package:nexlive/core/key_value_store.dart';

import '../support/dev_api.dart';
import 'mock_server.dart';

/// An app instance without UI: its own providers, in-memory store (one "install") and the real API.
class AppInstance {
  AppInstance._(this.container, this.store);

  factory AppInstance(MockServer mock) {
    final store = MemoryKeyValueStore();
    final container = ProviderContainer(
      retry: (_, _) => null,
      overrides: [apiBaseUrlProvider.overrideWithValue(mock.baseUrl), keyValueStoreProvider.overrideWithValue(store)],
    );
    return AppInstance._(container, store);
  }

  final ProviderContainer container;
  final MemoryKeyValueStore store;

  void dispose() => container.dispose();
}

const String kDemoPassword = 'Demo-Pass-1234';

extension MockDev on MockServer {
  DevApi get dev => DevApi(baseUrl);
}
