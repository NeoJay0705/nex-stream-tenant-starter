import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBehind } from '../lib/format';
import {
  FullscreenExitIcon,
  FullscreenIcon,
  PauseIcon,
  PlayIcon,
  VolumeIcon,
  VolumeOffIcon,
} from './Icons';
import type { PlayerHandle } from './HlsVideo';

/** Closer to the live edge than this counts as "live": the player holds back a few segments itself. */
const AT_LIVE_SECS = 5;
const POLL_MS = 250;
/** The overlay hides this long after the last pointer movement / tap while playing. */
export const HIDE_AFTER_MS = 3000;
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

/** iOS Safari only fullscreens the <video> itself, through this prefixed method. */
type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const ICON_BTN =
  'inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50';

/** Mirrors the video's paused/muted state into React (events fire for every cause, e.g. autoplay). */
function useVideoState(video: HTMLVideoElement | null) {
  const [state, setState] = useState({ paused: true, muted: false });
  useEffect(() => {
    if (!video) return;
    const sync = () => setState({ paused: video.paused, muted: video.muted });
    sync();
    const events = ['play', 'pause', 'playing', 'ended', 'volumechange', 'emptied'];
    for (const e of events) video.addEventListener(e, sync);
    return () => {
      for (const e of events) video.removeEventListener(e, sync);
    };
  }, [video]);
  return state;
}

/**
 * YouTube-style auto-hide. Visible while paused, dragging the slider or with keyboard focus in the
 * bar; otherwise only for HIDE_AFTER_MS after pointer activity (mouse: enter/move over `shell`;
 * touch: a tap on the video toggles, a tap on a control only keeps it up).
 */
function useAutoHide(
  shell: RefObject<HTMLElement | null>,
  bar: RefObject<HTMLElement | null>,
  video: HTMLVideoElement | null,
  paused: boolean,
) {
  const [active, setActive] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [focused, setFocused] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const touch = useRef(false);

  const clear = useCallback(() => window.clearTimeout(timer.current), []);
  const poke = useCallback(() => {
    clear();
    setActive(true);
    timer.current = window.setTimeout(() => setActive(false), HIDE_AFTER_MS);
  }, [clear]);
  const hide = useCallback(() => {
    clear();
    setActive(false);
  }, [clear]);

  useEffect(() => {
    const el = shell.current;
    const barEl = bar.current;
    if (!el || !barEl) return;
    const inBar = (t: EventTarget | null) => t instanceof Node && barEl.contains(t);
    const onMouse = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') poke();
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') hide();
    };
    const onDown = (e: PointerEvent) => {
      touch.current = e.pointerType === 'touch';
      if (inBar(e.target) && e.target instanceof HTMLInputElement) setDragging(true);
    };
    const onClick = (e: MouseEvent) => {
      if (!touch.current) return;
      if (inBar(e.target)) poke();
      else if (barEl.dataset.visible === 'true') hide();
      else poke();
    };
    const onKey = () => poke();
    const onFocusIn = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(':focus-visible')) setFocused(true);
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!(e.relatedTarget instanceof Node && barEl.contains(e.relatedTarget))) setFocused(false);
    };
    const endDrag = () => {
      setDragging(false);
    };
    el.addEventListener('pointerenter', onMouse);
    el.addEventListener('pointermove', onMouse);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('click', onClick);
    barEl.addEventListener('keydown', onKey);
    barEl.addEventListener('focusin', onFocusIn);
    barEl.addEventListener('focusout', onFocusOut);
    // Playback starting or resuming starts the countdown (the bar was up because of the pause).
    video?.addEventListener('playing', poke);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      el.removeEventListener('pointerenter', onMouse);
      el.removeEventListener('pointermove', onMouse);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('click', onClick);
      barEl.removeEventListener('keydown', onKey);
      barEl.removeEventListener('focusin', onFocusIn);
      barEl.removeEventListener('focusout', onFocusOut);
      video?.removeEventListener('playing', poke);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      clear();
    };
  }, [shell, bar, video, poke, hide, clear]);

  // After a drag ends the countdown starts again.
  useEffect(() => {
    if (!dragging) return;
    return () => poke();
  }, [dragging, poke]);

  return paused || dragging || focused || active;
}

/**
 * E8: seek bar over `video.seekable` (the sliding DVR window) for a recorded live stream.
 * The right end is the live edge; "LIVE" returns to it; the label shows how far behind playback is.
 */
export function RewindBar({
  handle,
  fullscreenTarget,
}: {
  handle: PlayerHandle | null;
  /** The element to fullscreen (the player plus this bar, so the bar stays usable). */
  fullscreenTarget: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const [m, setM] = useState<Metrics | null>(null);
  const { paused, muted } = useVideoState(handle?.video ?? null);
  const [fullscreen, setFullscreen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const visible = useAutoHide(fullscreenTarget, barRef, handle?.video ?? null, paused);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === fullscreenTarget.current);
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [fullscreenTarget]);

  const togglePlay = () => {
    const v = handle?.video;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    const el = fullscreenTarget.current;
    const video: WebkitVideo | undefined = handle?.video;
    if (el && typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => undefined);
    } else video?.webkitEnterFullscreen?.();
  };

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
      ref={barRef}
      className="rewind-overlay absolute inset-x-0 bottom-0 z-10 px-2 pt-10 pb-1.5 text-white sm:px-3 sm:pb-2"
      data-testid="rewind-bar"
      data-visible={visible}
      data-behind={Math.round(behind)}
      role="group"
      aria-label={t('rewindGroup')}
    >
      <div className="rewind-row flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        <button
          type="button"
          className={ICON_BTN}
          data-testid="rewind-play"
          aria-pressed={!paused}
          aria-label={paused ? t('rewindPlay') : t('rewindPause')}
          disabled={!handle}
          onClick={togglePlay}
        >
          {paused ? <PlayIcon width={18} height={18} /> : <PauseIcon width={18} height={18} />}
        </button>
        <button
          type="button"
          className={ICON_BTN}
          data-testid="rewind-mute"
          aria-pressed={muted}
          aria-label={muted ? t('rewindUnmute') : t('rewindMute')}
          disabled={!handle}
          onClick={() => {
            handle?.setMuted(!muted);
          }}
        >
          {muted ? <VolumeOffIcon /> : <VolumeIcon />}
        </button>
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
          className="seek order-first h-6 min-w-0 basis-full cursor-pointer sm:order-none sm:h-8 sm:flex-1 sm:basis-0 disabled:cursor-not-allowed disabled:opacity-50"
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
          className="min-w-[4.5rem] flex-1 text-right sm:flex-none sm:shrink-0 font-mono text-sm font-semibold tabular-nums"
          data-testid="rewind-behind"
          aria-live="off"
        >
          {!atLive && formatBehind(behind)}
        </span>
        <button
          type="button"
          className={ICON_BTN}
          data-testid="rewind-fullscreen"
          aria-pressed={fullscreen}
          aria-label={fullscreen ? t('rewindExitFullscreen') : t('rewindFullscreen')}
          disabled={!handle}
          onClick={toggleFullscreen}
        >
          {fullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
        </button>
      </div>
    </div>
  );
}
