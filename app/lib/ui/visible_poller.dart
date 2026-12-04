import 'dart:async';

import 'package:material_ui/material_ui.dart';

/// Calls [onPoll] every [interval] (design D8: 5 s) while the screen is visible: not in an inactive tab
/// (`TickerMode`) and the app in the foreground. Becoming visible again polls at once.
class VisiblePoller extends StatefulWidget {
  const VisiblePoller({
    required this.onPoll,
    required this.child,
    this.interval = const Duration(seconds: 5),
    super.key,
  });

  final VoidCallback onPoll;
  final Duration interval;
  final Widget child;

  @override
  State<VisiblePoller> createState() => _VisiblePollerState();
}

class _VisiblePollerState extends State<VisiblePoller> with WidgetsBindingObserver {
  Timer? _timer;
  bool _tabActive = true;
  bool _foreground = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final active = TickerMode.valuesOf(context).enabled;
    final wasActive = _tabActive;
    _tabActive = active;
    _sync(pollNow: active && !wasActive);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final fg = state == AppLifecycleState.resumed;
    final was = _foreground;
    _foreground = fg;
    _sync(pollNow: fg && !was);
  }

  void _sync({required bool pollNow}) {
    final shouldRun = _tabActive && _foreground;
    if (shouldRun && _timer == null) {
      _timer = Timer.periodic(widget.interval, (_) => widget.onPoll());
      // Not inside the build phase (`didChangeDependencies` runs there and `onPoll` may invalidate a provider).
      if (pollNow) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && _timer != null) widget.onPoll();
        });
      }
    } else if (!shouldRun) {
      _timer?.cancel();
      _timer = null;
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
