import { useEffect, useRef, useState } from 'react';
import type Hls from 'hls.js';

export type AutoPlay = 'muted' | 'sound-then-muted' | false;

/** What the rewind bar (E8) needs from the player. */
export interface PlayerHandle {
  video: HTMLVideoElement;
  /** Live edge in media time: `hls.liveSyncPosition`, or the end of `seekable` (native HLS). */
  liveEdge: () => number | null;
  /** Seeks to a media time (inside `video.seekable`). */
  seekTo: (time: number) => void;
  /** Seeks to the live edge and plays. */
  goLive: () => void;
  /** Mutes or unmutes (the rewind bar's mute button). */
  setMuted: (muted: boolean) => void;
}

interface HlsVideoProps {
  src: string;
  autoPlay: AutoPlay;
  controls?: boolean;
  label: string;
  className?: string;
  /** Fires when playback starts or stops (drives the heartbeat). */
  onPlayingChange?: (playing: boolean) => void;
  testId?: string;
  /**
   * E8: rewind-capable live stream. hls.js then reports `duration = Infinity`, so `video.seekable`
   * is the sliding DVR window (by default it would be `[0, duration]`).
   */
  rewind?: boolean;
  /** Receives the player handle once the video element exists, and `null` on teardown. */
  onHandle?: (handle: PlayerHandle | null) => void;
}

// Safari plays HLS natively (and its MSE support is partial); elsewhere hls.js is used.
const isSafari = () =>
  /^((?!chrome|chromium|android|crios|fxios).)*safari/i.test(navigator.userAgent);

/** <video> fed by hls.js, or natively on Safari. */
export function HlsVideo({
  src,
  autoPlay,
  controls = false,
  label,
  className = '',
  onPlayingChange,
  testId,
  rewind = false,
  onHandle,
}: HlsVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const cbRef = useRef(onPlayingChange);
  const handleRef = useRef(onHandle);
  useEffect(() => {
    cbRef.current = onPlayingChange;
    handleRef.current = onHandle;
  });

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let cancelled = false;
    let hls: Hls | undefined;

    const seekableEnd = () =>
      video.seekable.length > 0 ? video.seekable.end(video.seekable.length - 1) : null;
    const liveEdge = () => {
      const sync = hls?.liveSyncPosition;
      return typeof sync === 'number' && Number.isFinite(sync) ? sync : seekableEnd();
    };
    handleRef.current?.({
      video,
      liveEdge,
      seekTo: (time) => {
        video.currentTime = time;
      },
      setMuted: (muted) => {
        video.muted = muted;
      },
      goLive: () => {
        const edge = liveEdge();
        if (edge !== null) video.currentTime = edge;
        void video.play().catch(() => undefined);
      },
    });

    const startPlayback = () => {
      if (!autoPlay) return;
      video.muted = autoPlay === 'muted';
      video.play().catch(() => {
        if (autoPlay !== 'sound-then-muted') return;
        // Autoplay with sound was refused: fall back to muted, then to a click.
        video.muted = true;
        video.play().catch(() => setBlocked(true));
      });
    };

    const native = video.canPlayType('application/vnd.apple.mpegurl') !== '';
    // hls.js is loaded on demand (large); Safari plays HLS natively.
    void import('hls.js').then(({ default: HlsLib }) => {
      if (cancelled) return;
      if (native && (isSafari() || !HlsLib.isSupported())) {
        video.src = src;
      } else if (HlsLib.isSupported()) {
        const instance = new HlsLib({ lowLatencyMode: true, liveDurationInfinity: rewind });
        hls = instance;
        instance.on(HlsLib.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === HlsLib.ErrorTypes.NETWORK_ERROR) instance.startLoad();
          else if (data.type === HlsLib.ErrorTypes.MEDIA_ERROR) instance.recoverMediaError();
          else instance.destroy();
        });
        instance.loadSource(src);
        instance.attachMedia(video);
      }
      startPlayback();
    });

    return () => {
      cancelled = true;
      handleRef.current?.(null);
      cbRef.current?.(false);
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [src, autoPlay, rewind]);

  return (
    <video
      ref={ref}
      data-testid={testId}
      className={className}
      aria-label={label}
      // Rewind channels have their own bar with a play button, which also covers blocked autoplay.
      controls={controls || (blocked && !rewind)}
      muted={autoPlay === 'muted'}
      loop={false}
      playsInline
      preload="auto"
      onPlaying={() => {
        setBlocked(false);
        cbRef.current?.(true);
      }}
      onPause={() => cbRef.current?.(false)}
      onEnded={() => cbRef.current?.(false)}
      onError={() => cbRef.current?.(false)}
    />
  );
}
