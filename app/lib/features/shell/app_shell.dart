import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/locale.dart';
import '../../core/session/session_controller.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';

/// Language switch of the app bar, reachable by guests too (P5). It sets the saved preference; `PATCH /me` only
/// follows when someone is logged in (the locale controller decides).
class LanguageMenu extends ConsumerWidget {
  const LanguageMenu({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final saved = ref.watch(localePreferenceProvider);
    PopupMenuItem<Locale?> item(Key key, String label, Locale? value) =>
        CheckedPopupMenuItem<Locale?>(key: key, value: value, checked: saved == value, child: Text(label));
    return PopupMenuButton<Locale?>(
      key: const ValueKey('language-menu'),
      tooltip: l.settingsLanguage,
      icon: const Icon(Icons.language),
      onSelected: (value) => ref.read(localePreferenceProvider.notifier).set(value),
      itemBuilder: (context) => [
        item(const ValueKey('language-system'), l.settingsLanguageSystem, null),
        item(const ValueKey('language-en'), l.languageEnglish, kLocaleEn),
        item(const ValueKey('language-zh-TW'), l.languageZhTw, kLocaleZhTw),
      ],
    );
  }
}

/// App bar + bottom navigation around the tab branches (Home, My channel, Settings).
class AppShell extends ConsumerWidget {
  const AppShell({required this.navigationShell, super.key});

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final me = ref.watch(sessionControllerProvider).value;
    final loggedIn = me != null;
    // Operators have no channel: no creator entry (design §3). Branches: 0 Home, 1 Creator, 2 Settings.
    final branches = [0, if (me?.role != Role.operator_) 1, 2];
    final selected = branches.indexOf(navigationShell.currentIndex).clamp(0, branches.length - 1);
    final destinations = {
      0: NavigationDestination(
        icon: const Icon(Icons.home_outlined),
        selectedIcon: const Icon(Icons.home),
        label: l.navHome,
      ),
      1: NavigationDestination(
        icon: const Icon(Icons.videocam_outlined),
        selectedIcon: const Icon(Icons.videocam),
        label: l.navCreator,
      ),
      2: NavigationDestination(
        icon: const Icon(Icons.settings_outlined),
        selectedIcon: const Icon(Icons.settings),
        label: l.navSettings,
      ),
    };
    return Scaffold(
      appBar: AppBar(
        title: const BrandMark(size: NxType.sizeXl),
        actions: [
          // Q16: search from Home.
          if (navigationShell.currentIndex == 0)
            IconButton(
              key: const ValueKey('search-button'),
              tooltip: l.searchLabel,
              icon: const Icon(Icons.search),
              onPressed: () => context.push('/search'),
            ),
          const LanguageMenu(),
          if (!loggedIn) ...[
            TextButton(onPressed: () => context.push('/login'), child: Text(l.navLogin)),
            TextButton(onPressed: () => context.push('/signup'), child: Text(l.navSignup)),
          ],
        ],
      ),
      body: navigationShell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: selected,
        onDestinationSelected: (i) =>
            navigationShell.goBranch(branches[i], initialLocation: branches[i] == navigationShell.currentIndex),
        destinations: [for (final b in branches) destinations[b]!],
      ),
    );
  }
}
