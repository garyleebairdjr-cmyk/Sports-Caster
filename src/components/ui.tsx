import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { AlertTriangle, Check, Download, FolderOpen, RefreshCw } from 'lucide-react';
import { revealFile, saveFile } from '../lib/export';
import type { TeamRef } from '../api/espn';
import { leagueLogo, type League } from '../config/leagues';
import { useIsDark } from '../lib/prefs';

export function TeamLogo({ team, size = 32, className = '' }: { team?: Partial<TeamRef>; size?: number; className?: string }) {
  const dark = useIsDark();
  const [failed, setFailed] = useState(false);
  const src = dark ? team?.logoDark ?? team?.logo : team?.logo;
  if (!src || failed) {
    const label = (team?.abbreviation || team?.shortName || '?').slice(0, 3);
    return (
      <span
        className={`logo-fallback ${className}`}
        style={{ width: size, height: size, fontSize: size * 0.32, background: team?.color ?? 'var(--surface-3)' }}
        aria-label={team?.name}
      >
        {label}
      </span>
    );
  }
  return (
    <img
      className={`team-logo ${className}`}
      src={src}
      width={size}
      height={size}
      alt={team?.name ?? ''}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function Avatar({ src, name, size = 40 }: { src?: string; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('');
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {src && !failed ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : initials}
    </span>
  );
}

export function Img({ src, alt = '', className, size }: { src?: string; alt?: string; className?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return <img src={src} alt={alt} className={className} width={size} height={size} loading="lazy" onError={() => setFailed(true)} />;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="spinner" />
      <span className="muted">{label}…</span>
    </div>
  );
}

export function SkeletonGrid({ count = 6, height = 132 }: { count?: number; height?: number }) {
  return (
    <div className="grid-cards">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ height }} />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Something went wrong';
  return (
    <div className="state card">
      <AlertTriangle size={28} className="warn" />
      <div>
        <strong>Couldn't load this data</strong>
        <div className="muted small">{msg}. Check your connection and try again.</div>
      </div>
      {onRetry && (
        <button className="btn" onClick={onRetry}>
          <RefreshCw size={15} /> Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="state card empty">
      {icon}
      <strong>{title}</strong>
      {children && <div className="muted small">{children}</div>}
    </div>
  );
}

export function Tabs({ items }: { items: { to: string; label: string; end?: boolean }[] }) {
  return (
    <nav className="tabs" aria-label="Sections">
      {items.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Section({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`section ${className}`}>
      {(title || action) && (
        <div className="section-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatusPill({ state, text }: { state: 'pre' | 'in' | 'post'; text: string }) {
  return (
    <span className={`pill pill-${state}`}>
      {state === 'in' && <span className="live-dot" />}
      {text}
    </span>
  );
}

export function LeagueLogo({ league, size = 24, className }: { league: League; size?: number; className?: string }) {
  const dark = useIsDark();
  return <Img src={leagueLogo(league, dark)} size={size} className={className} />;
}

/** Small "CSV" download button. `build` makes the file when clicked; shows where it was saved. */
export function DownloadButton({ build, title = 'Download as CSV' }: { build: () => { name: string; csv: string } | undefined; title?: string }) {
  const [saved, setSaved] = useState<{ path?: string; error?: string }>();
  const click = async () => {
    const f = build();
    if (!f) return;
    try {
      setSaved({ path: await saveFile(f.name, f.csv) });
    } catch (e) {
      setSaved({ error: String(e) });
    }
    setTimeout(() => setSaved(undefined), 8000);
  };
  return (
    <span className="download">
      <button className="btn ghost sm" onClick={click} title={title} aria-label={title}>
        <Download size={14} /> CSV
      </button>
      {saved?.path && (
        <button className="download-note" onClick={() => revealFile(saved.path!)} title="Show in folder">
          <Check size={13} /> Saved to {saved.path} <FolderOpen size={13} />
        </button>
      )}
      {saved?.error && <span className="download-note error">Couldn't save: {saved.error}</span>}
    </span>
  );
}
