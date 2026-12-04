import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';
import 'creator_parts.dart';

enum _Tab { obs, larix }

/// Setup guide: OBS and Larix steps with the real Server URL and stream key, recommended settings, codec rule (P14).
class GuideScreen extends ConsumerWidget {
  const GuideScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return CreatorGuard(
      builder: (_) => CreatorShell(
        page: CreatorPage.guide,
        title: l.guideTitle,
        subtitle: l.guideSubtitle,
        children: [WithChannel(builder: (channel) => GuideBody(channel: channel))],
      ),
    );
  }
}

class GuideBody extends StatefulWidget {
  const GuideBody({required this.channel, super.key});

  final CreatorChannel channel;

  @override
  State<GuideBody> createState() => _GuideBodyState();
}

class _GuideBodyState extends State<GuideBody> {
  _Tab _tab = _Tab.obs;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final channel = widget.channel;
    final serverUrl = channel.serverUrl;
    final ready = channel.status != CreatorChannelStatus.preparing && serverUrl != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SegmentedButton<_Tab>(
                key: const ValueKey('guide-tabs'),
                showSelectedIcon: false,
                segments: [
                  ButtonSegment(
                    value: _Tab.obs,
                    label: Text(l.guideTabObs, textAlign: TextAlign.center),
                  ),
                  ButtonSegment(
                    value: _Tab.larix,
                    label: Text(l.guideTabLarix, textAlign: TextAlign.center),
                  ),
                ],
                selected: {_tab},
                onSelectionChanged: (s) => setState(() => _tab = s.first),
              ),
              const Gap(NxSpace.s5),
              if (!ready)
                MessageBanner(l.guidePreparing)
              else if (_tab == _Tab.obs)
                _ObsSteps(serverUrl: serverUrl)
              else
                _LarixSteps(serverUrl: serverUrl),
            ],
          ),
        ),
        const Gap(NxSpace.s4),
        _CodecRule(channel: channel),
      ],
    );
  }
}

class _Step extends StatelessWidget {
  const _Step({required this.number, required this.text, this.child});

  final int number;
  final String text;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: NxSpace.s5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 32,
            height: 32,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: Colors.white.withValues(alpha: 0.04),
              border: Border.all(color: NxColors.borderStrong),
            ),
            child: Text(
              '$number',
              style: Theme.of(context).textTheme.labelMedium!.copyWith(fontWeight: NxType.weightBold),
            ),
          ),
          const SizedBox(width: NxSpace.s3),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(text, style: Theme.of(context).textTheme.bodyLarge),
                  if (child != null) ...[const Gap(NxSpace.s3), child!],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Recommended extends StatelessWidget {
  const _Recommended({required this.rows});

  final List<(String, String)> rows;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(NxSpace.s4),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.03),
        borderRadius: BorderRadius.circular(NxRadius.md),
        border: Border.all(color: NxColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.guideRecommended, style: theme.textTheme.titleSmall),
          const Gap(NxSpace.s3),
          for (final (k, v) in rows)
            Padding(
              padding: const EdgeInsets.only(bottom: NxSpace.s2),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    flex: 2,
                    child: Text(k, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
                  ),
                  Expanded(
                    flex: 3,
                    child: Text(v, style: theme.textTheme.bodyMedium!.copyWith(fontWeight: NxType.weightSemibold)),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _ObsSteps extends StatelessWidget {
  const _ObsSteps({required this.serverUrl});

  final String serverUrl;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Step(number: 1, text: l.guideObs1),
        _Step(number: 2, text: l.guideObs2),
        _Step(
          number: 3,
          text: l.guideObs3,
          child: ServerUrlRow(url: serverUrl),
        ),
        _Step(
          number: 4,
          text: l.guideObs4,
          child: StreamKeyRow(label: l.creatorStreamKey, idPrefix: 'guide-stream-key'),
        ),
        _Step(number: 5, text: l.guideObs5),
        _Step(number: 6, text: l.guideObs6),
        _Recommended(
          rows: [
            (l.guideSetVideoEncoder, l.guideValVideoEncoder),
            (l.guideSetRate, l.guideValRate),
            (l.guideSetBitrate, l.guideValObsBitrate),
            (l.guideSetKeyframe, l.guideValKeyframe),
            (l.guideSetAudio, l.guideValAudio),
          ],
        ),
      ],
    );
  }
}

class _LarixSteps extends StatelessWidget {
  const _LarixSteps({required this.serverUrl});

  final String serverUrl;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Step(number: 1, text: l.guideLarix1),
        _Step(number: 2, text: l.guideLarix2),
        _Step(
          number: 3,
          text: l.guideLarix3,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              StreamKeyRow(label: l.guideFullUrl, prefix: '$serverUrl/', idPrefix: 'guide-full-url'),
              const Gap(NxSpace.s2),
              Text(l.guideLarix4, style: Theme.of(context).textTheme.bodyMedium!.copyWith(color: NxColors.textFaint)),
            ],
          ),
        ),
        _Step(number: 4, text: l.guideLarix5),
        _Step(number: 5, text: l.guideLarix6),
        _Recommended(
          rows: [
            (l.guideSetVideo, l.guideValLarixVideo),
            (l.guideSetBitrate, l.guideValLarixBitrate),
            (l.guideSetKeyframe, l.guideValKeyframe),
            (l.guideSetAudio, l.guideValAudio),
          ],
        ),
      ],
    );
  }
}

class _CodecRule extends StatelessWidget {
  const _CodecRule({required this.channel});

  final CreatorChannel channel;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final source = channel.qualityMode == QualityMode.sourceOnly;
    final mode = source ? l.chQualitySourceTitle : l.chQualityAbrTitle;
    TextStyle style(bool emphasized) => theme.textTheme.bodyMedium!.copyWith(
      color: emphasized ? NxColors.text : NxColors.textMuted,
      fontWeight: emphasized ? NxType.weightSemibold : NxType.weightRegular,
    );
    return Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(header: true, child: Text(l.guideCodecTitle, style: theme.textTheme.titleLarge)),
          const Gap(NxSpace.s3),
          Text(l.guideCodecSource, style: style(source)),
          const Gap(NxSpace.s2),
          Text(l.guideCodecAbr, style: style(!source)),
          const Gap(NxSpace.s3),
          Text(l.guideCodecCurrent(mode), style: theme.textTheme.bodyMedium),
          const Gap(NxSpace.s3),
          MessageBanner(l.guideAbrNote),
        ],
      ),
    );
  }
}
