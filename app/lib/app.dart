import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'core/api_error.dart';
import 'core/locale.dart';
import 'core/session/session_controller.dart';
import 'l10n/app_localizations.dart';
import 'routing/router.dart';
import 'theme/app_theme.dart';
import 'theme/tokens.g.dart';
import 'ui/l10n_x.dart';
import 'ui/widgets.dart';

class NexliveApp extends ConsumerWidget {
  const NexliveApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    final preference = ref.watch(localePreferenceProvider);
    return MaterialApp.router(
      onGenerateTitle: (context) => context.l10n.brand,
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      themeMode: ThemeMode.dark, // dark only in iteration 1 (design §7)
      darkTheme: buildAppTheme(),
      routerConfig: router,
      locale: preference,
      supportedLocales: kSupportedLocales,
      localeListResolutionCallback: (locales, supported) => resolveDeviceLocale(locales),
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      builder: (context, child) => _SessionGate(child: child ?? const SizedBox.shrink()),
    );
  }
}

/// Holds the UI back until the stored session is restored; a failed restore (offline) offers a retry.
class _SessionGate extends ConsumerWidget {
  const _SessionGate({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionControllerProvider);
    if (session.hasValue) return child;
    final l = context.l10n;
    return Scaffold(
      body: Center(
        child: session.hasError
            ? Padding(
                padding: const EdgeInsets.all(NxSpace.s5),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const BrandMark(),
                    const Gap(NxSpace.s5),
                    MessageBanner(localizeError(l, session.error!), kind: BannerKind.error),
                    const Gap(NxSpace.s4),
                    GradientButton(label: l.commonRetry, onPressed: () => ref.invalidate(sessionControllerProvider)),
                  ],
                ),
              )
            : Semantics(label: l.commonLoading, child: const CircularProgressIndicator()),
      ),
    );
  }
}
