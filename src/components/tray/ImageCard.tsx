import type { ReactNode } from "react";

/** Square preview card with checkerboard transparency background. */

interface ImageCardProps {
  url: string | null;
  alt: string;
  title: string;
  subtitle: string;
  pixelated?: boolean;
  onClick: () => void;
  onRemove: () => void;
  badge?: ReactNode;
  actions?: ReactNode;
}

export function ImageCard({
  url,
  alt,
  title,
  subtitle,
  pixelated,
  onClick,
  onRemove,
  badge,
  actions,
}: ImageCardProps) {
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-white/5 bg-surface-raised">
      <button
        type="button"
        onClick={onClick}
        className="checkerboard relative block aspect-square w-full cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        aria-label={`View ${title}`}
      >
        {url ? (
          <img
            src={url}
            alt={alt}
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-contain p-2 ${pixelated ? "pixelated" : ""}`}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-xs text-ink-faint">
            Loading…
          </span>
        )}
        {badge && <span className="absolute left-2 top-2">{badge}</span>}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${title}`}
        title="Remove"
        className="absolute right-2 top-2 rounded-md bg-black/60 p-1.5 text-ink-muted opacity-100 transition hover:bg-red-500/80 hover:text-white"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
          <path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium" title={title}>
            {title}
          </p>
          <p className="truncate text-xs text-ink-faint" title={subtitle}>
            {subtitle}
          </p>
        </div>
        {actions}
      </div>
    </div>
  );
}