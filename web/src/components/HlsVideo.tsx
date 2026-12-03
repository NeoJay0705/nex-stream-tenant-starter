import { useEffect, useRef, useState } from 'react';
import type Hls from 'hls.js';

export type AutoPlay = 'muted' | 'sound-then-muted' | false;

interface HlsVideoProps {
  src: string;
  autoPlay: AutoPlay;
  controls?: boolean;
  label: string;
  className?: string;
  /** Fires when playback starts or stops (drives the heartbeat). */
  onPlayingChange?: (playing: boolean) => void;
  testId?: string;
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
}: HlsVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const cbRef = useRef(onPlayingChange);
  useEffect(() => {
    cbRef.current = onPlayingChange;
  });

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let cancelled = false;
    let hls: Hls | undefined;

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
        const instance = new HlsLib({ lowLatencyMode: true });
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
      cbRef.current?.(false);
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [src, autoPlay]);

  return (
    <video
      ref={ref}
      data-testid={testId}
      className={className}
      aria-label={label}
      controls={controls || blocked}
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
