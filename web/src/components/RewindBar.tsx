import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBehind } from '../lib/format';
import type { PlayerHandle } from './HlsVideo';

/** Closer to the live edge than this counts as "live": the player holds back a few segments itself. */
const AT_LIVE_SECS = 5;
const POLL_MS = 250;
/**
 * The bar starts this far inside the window. hls.js yanks the playhead to the live edge when it is
 * left outside the sliding window while the buffer is still empty; the window start moves up to one
 * segment per playlist reload, so a seek to the exact start can lose that race. Three 2 s segments
 * of margin leave time to load the target.
 */
const START_MARGIN_SECS = 6;

interface Metrics {
  start: number;
  edge: number;
  pos: number;
}

function read(h: PlayerHandle): Metrics | null {
  const { video } = h;
  const r = video.seekable;
  if (r.length === 0) return null;
  const windowStart = r.start(0);
  const end = r.end(r.length - 1);
  const edge = Math.min(Math.max(h.liveEdge() ?? end, windowStart), end);
  const start =
    edge - windowStart > 2 * START_MARGIN_SECS ? windowStart + START_MARGIN_SECS : windowStart;
  return { start, edge, pos: Math.min(Math.max(video.currentTime, start), edge) };
}

/**
 * E8: seek bar over `video.seekable` (the sliding DVR window) for a recorded live stream.
 * The right end is the live edge; "LIVE" returns to it; the label shows how far behind playback is.
 */
export function RewindBar({ handle }: { handle: PlayerHandle | null }) {
  const { t } = useTranslation();
  const [m, setM] = useState<Metrics | null>(null);

  useEffect(() => {
    if (!handle) return;
    const tick = () => setM(read(handle));
    tick();
    const id = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(id);
  }, [handle]);

  const behind = m ? Math.max(0, m.edge - m.pos) : 0;
  const atLive = behind < AT_LIVE_SECS;
  const pct = m && m.edge > m.start ? ((m.pos - m.start) / (m.edge - m.start)) * 100 : 0;
  const usable = handle !== null && m !== null && m.edge - m.start >= 1;

  return (
    <div
      className="flex min-w-0 items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2"
      data-testid="rewind-bar"
      data-behind={Math.round(behind)}
      role="group"
      aria-label={t('rewindGroup')}
    >
      <button
        type="button"
        className="live-pill min-h-8 shrink-0 cursor-pointer px-3"
        data-tone={atLive ? 'live' : 'offline'}
        data-testid="rewind-live"
        aria-pressed={atLive}
        aria-label={t('rewindBackToLive')}
        disabled={!usable}
        onClick={() => handle?.goLive()}
      >
        {t('rewindLive')}
      </button>
      <input
        type="range"
        className="seek h-8 min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        style={{ ['--pct' as string]: `${pct}%` }}
        data-testid="rewind-seek"
        aria-label={t('rewindSeek')}
        aria-valuetext={
          atLive ? t('rewindAtLive') : t('rewindBehind', { time: formatBehind(behind) })
        }
        min={m?.start ?? 0}
        max={m?.edge ?? 1}
        step="any"
        value={m?.pos ?? 0}
        disabled={!usable}
        onChange={(e) => {
          handle?.seekTo(Number(e.target.value));
        }}
      />
      <span
        className="min-w-[4.5rem] shrink-0 text-right font-mono text-sm font-semibold tabular-nums"
        data-testid="rewind-behind"
        aria-live="off"
      >
        {!atLive && formatBehind(behind)}
      </span>
    </div>
  );
}
