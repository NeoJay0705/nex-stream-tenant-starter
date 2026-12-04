import 'package:api_client/api_client.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/session/session_controller.dart';
import '../features/auth/forgot_password_screen.dart';
import '../features/auth/login_screen.dart';
import '../features/auth/reset_password_screen.dart';
import '../features/auth/signup_screen.dart';
import '../features/auth/verify_email_screen.dart';
import '../features/channel/channel_screen.dart';
import '../features/common/info_views.dart';
import '../features/creator/channel_settings_screen.dart';
import '../features/creator/dashboard_screen.dart';
import '../features/creator/guide_screen.dart';
import '../features/creator/replays_screen.dart';
import '../features/home/home_screen.dart';
import '../features/replay/replay_screen.dart';
import '../features/search/search_screen.dart';
import '../features/settings/settings_screen.dart';
import '../features/shell/app_shell.dart';

/// Where the app sends a request, given the account (null: guest). Null result: stay.
/// Rules (design §5, §6): settings and creator need a session; creator needs a verified non-operator;
/// unverified users see the verify prompt; login and signup are for guests only.
String? guardRedirect(Me? me, Uri uri) {
  final path = uri.path;
  final needsLogin = path == '/settings' || path == '/creator' || path.startsWith('/creator/');
  if (needsLogin && me == null) return '/login?next=${Uri.encodeQueryComponent(uri.toString())}';
  if (me != null && (path == '/creator' || path.startsWith('/creator/'))) {
    if (me.role == Role.operator_) return '/';
    if (!me.emailVerified && path != '/creator/verify') return '/creator/verify';
    if (me.emailVerified && path == '/creator/verify') return '/creator';
  }
  if (me != null && (path == '/login' || path == '/signup')) return safeNext(uri.queryParameters['next']);
  return null;
}

class _RouterRefresh extends ChangeNotifier {
  void ping() => notifyListeners();
}

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = _RouterRefresh();
  ref.listen(sessionControllerProvider, (_, _) => refresh.ping());
  final router = GoRouter(
    initialLocation: '/',
    refreshListenable: refresh,
    redirect: (context, state) => guardRedirect(ref.read(sessionControllerProvider).value, state.uri),
    errorBuilder: (context, state) => const NotFoundScreen(),
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => AppShell(navigationShell: shell),
        branches: [
          StatefulShellBranch(
            routes: [GoRoute(path: '/', builder: (context, state) => const HomeScreen())],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/creator',
                builder: (context, state) => const DashboardScreen(),
                routes: [
                  GoRoute(path: 'verify', builder: (context, state) => const UnverifiedPrompt()),
                  GoRoute(path: 'settings', builder: (context, state) => const ChannelSettingsScreen()),
                  GoRoute(path: 'guide', builder: (context, state) => const GuideScreen()),
                  GoRoute(path: 'replays', builder: (context, state) => const CreatorReplaysScreen()),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [GoRoute(path: '/settings', builder: (context, state) => const SettingsScreen())],
          ),
        ],
      ),
      GoRoute(path: '/search', builder: (context, state) => const SearchScreen()),
      GoRoute(path: '/signup', builder: (context, state) => const SignupScreen()),
      GoRoute(
        path: '/login',
        builder: (context, state) => LoginScreen(
          next: state.uri.queryParameters['next'],
          passwordUpdated: state.uri.queryParameters['notice'] == 'password-updated',
        ),
      ),
      GoRoute(
        path: '/verify-email',
        builder: (context, state) => VerifyEmailScreen(token: state.uri.queryParameters['token']),
      ),
      GoRoute(path: '/forgot-password', builder: (context, state) => const ForgotPasswordScreen()),
      GoRoute(
        path: '/reset-password',
        builder: (context, state) => ResetPasswordScreen(token: state.uri.queryParameters['token']),
      ),
      // `/@handle` like the web; anything else is not found.
      GoRoute(
        path: '/:atHandle',
        builder: (context, state) {
          final segment = state.pathParameters['atHandle'] ?? '';
          if (!segment.startsWith('@') || segment.length < 2) return const NotFoundScreen();
          return ChannelScreen(handle: segment.substring(1));
        },
        routes: [
          GoRoute(
            path: 'replays/:id',
            builder: (context, state) {
              final segment = state.pathParameters['atHandle'] ?? '';
              if (!segment.startsWith('@') || segment.length < 2) return const NotFoundScreen();
              return ReplayScreen(handle: segment.substring(1).toLowerCase(), id: state.pathParameters['id'] ?? '');
            },
          ),
        ],
      ),
    ],
  );
  ref.onDispose(() {
    router.dispose();
    refresh.dispose();
  });
  return router;
});
