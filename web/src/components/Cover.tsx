import { coverStyle, initials } from '../lib/cover';

interface CoverProps {
  handle: string;
  displayName: string;
  coverUrl: string | null;
  className?: string;
}

/** Channel cover: the uploaded image, or the D7 generated gradient with initials. */
export function Cover({ handle, displayName, coverUrl, className = '' }: CoverProps) {
  if (coverUrl) {
    return (
      <img
        src={coverUrl}
        alt=""
        loading="lazy"
        className={`cover-zoom size-full object-cover ${className}`}
      />
    );
  }
  return (
    <div
      className={`cover-zoom relative flex size-full items-center justify-center overflow-hidden ${className}`}
      style={coverStyle(handle)}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(80% 90% at 20% 0%, rgb(255 255 255 / 0.28), transparent 60%)',
        }}
      />
      <span className="relative text-5xl font-extrabold tracking-tight text-white/85 select-none drop-shadow-lg">
        {initials(displayName)}
      </span>
    </div>
  );
}

const SIZES = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg' } as const;

export function Avatar({
  handle,
  displayName,
  size = 'md',
}: {
  handle: string;
  displayName: string;
  size?: keyof typeof SIZES;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ring-1 ring-white/20 select-none ${SIZES[size]}`}
      style={coverStyle(handle)}
      aria-hidden="true"
    >
      {initials(displayName)}
    </span>
  );
}
