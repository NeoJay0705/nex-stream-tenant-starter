import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/session/session_controller.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';

/// App bar + bottom navigation around the tab branches (Home, My channel, Settings).
class AppShell extends ConsumerWidget {
  const AppShell({required this.navigationShell, super.key});

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final loggedIn = ref.watch(sessionControllerProvider).value != null;
    return Scaffold(
      appBar: AppBar(
        title: const BrandMark(size: NxType.sizeXl),
        actions: [
          if (!loggedIn) ...[
            TextButton(onPressed: () => context.push('/login'), child: Text(l.navLogin)),
            TextButton(onPressed: () => context.push('/signup'), child: Text(l.navSignup)),
          ],
        ],
      ),
      body: navigationShell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: navigationShell.currentIndex,
        onDestinationSelected: (i) => navigationShell.goBranch(i, initialLocation: i == navigationShell.currentIndex),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.home_outlined),
            selectedIcon: const Icon(Icons.home),
            label: l.navHome,
          ),
          NavigationDestination(
            icon: const Icon(Icons.videocam_outlined),
            selectedIcon: const Icon(Icons.videocam),
            label: l.navCreator,
          ),
          NavigationDestination(
            icon: const Icon(Icons.settings_outlined),
            selectedIcon: const Icon(Icons.settings),
            label: l.navSettings,
          ),
        ],
      ),
    );
  }
}
