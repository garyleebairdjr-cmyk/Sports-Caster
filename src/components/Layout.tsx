import { useEffect, useId, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, Download, Home, Medal, Megaphone, Menu, Moon, Monitor, Sparkles, Star, Sun, X } from 'lucide-react';
import { LEAGUES, SPORT_GROUPS, type SportKind } from '../config/leagues';
import { usePrefs } from '../lib/prefs';
import { useRemoteConfig } from '../config/remote';
import { openExternal } from '../lib/external';
import { Img, LeagueLogo } from './ui';

export const SPORT_ICON: Record<SportKind | 'olympics', string> = {
  soccer: '⚽',
  football: '🏈',
  baseball: '⚾',
  olympics: '🏅',
};

function Brand() {
  const gid = `bg-${useId().replace(/:/g, '')}`;
  return (
    <Link to="/" className="brand">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="8" fill={`url(#${gid})`} />
        <path d="M9 21.5c1.6 1.4 3.9 2.2 6.4 2.2 3.6 0 6.1-1.8 6.1-4.6 0-2.6-1.9-3.7-5.3-4.4l-1.6-.3c-1.7-.4-2.4-.9-2.4-1.8 0-1.1 1.1-1.8 2.8-1.8 1.8 0 3.4.6 4.6 1.6l1.7-2.4c-1.5-1.3-3.7-2.1-6.3-2.1-3.4 0-5.9 1.9-5.9 4.6 0 2.5 1.7 3.8 5 4.4l1.6.3c1.9.4 2.7.9 2.7 1.9 0 1.2-1.2 1.9-3.1 1.9-2 0-3.9-.8-5.2-2.1z" fill="#fff" />
      </svg>
      <span className="brand-text">
        Sports<b>Caster</b>
      </span>
    </Link>
  );
}

function ThemeSwitch() {
  const { theme, setTheme } = usePrefs();
  const opts = [
    { v: 'light' as const, icon: <Sun size={15} />, label: 'Light' },
    { v: 'system' as const, icon: <Monitor size={15} />, label: 'System' },
    { v: 'dark' as const, icon: <Moon size={15} />, label: 'Dark' },
  ];
  return (
    <div className="theme-switch" role="radiogroup" aria-label="Theme">
      {opts.map((o) => (
        <button key={o.v} role="radio" aria-checked={theme === o.v} title={o.label} className={theme === o.v ? 'on' : ''} onClick={() => setTheme(o.v)}>
          {o.icon}
        </button>
      ))}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { favorites } = usePrefs();
  return (
    <div className="sidebar-inner" onClick={(e) => (e.target as HTMLElement).closest('a') && onNavigate?.()}>
      <div className="sidebar-head">
        <Brand />
      </div>
      <nav className="side-nav">
        <NavLink to="/" end className="side-link">
          <Home size={17} /> Home
        </NavLink>
        <NavLink to="/olympics" className="side-link">
          <Medal size={17} /> Olympic Games
        </NavLink>

        {favorites.length > 0 && (
          <>
            <div className="side-group">
              <Star size={12} /> Favorites
            </div>
            {favorites.map((f) => (
              <NavLink key={`${f.league}:${f.id}`} to={`/league/${f.league}/team/${f.id}`} className="side-link league">
                <Img src={f.logo} size={20} className="side-logo" />
                <span className="truncate">{f.name}</span>
              </NavLink>
            ))}
          </>
        )}

        {SPORT_GROUPS.map((g) => (
          <div key={g.sport}>
            <NavLink to={`/sport/${g.sport}`} className="side-group link">
              <span>{SPORT_ICON[g.sport]}</span> {g.label}
            </NavLink>
            {LEAGUES.filter((l) => l.sport === g.sport).map((l) => (
              <NavLink key={l.key} to={`/league/${l.key}`} className="side-link league">
                <LeagueLogo league={l} size={20} className="side-logo" />
                <span className="truncate">{l.short}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <ThemeSwitch />
        <span className="muted tiny">Data: ESPN · Wikipedia</span>
      </div>
    </div>
  );
}

function dismissed(id: string) {
  try {
    return localStorage.getItem(`sc.dismiss.${id}`) === '1';
  } catch {
    return false;
  }
}

/** Update-available and announcement banners driven by the remote config / latest release. */
function Notices() {
  const { update, config } = useRemoteConfig();
  const [, force] = useState(0);
  const dismiss = (id: string) => {
    try {
      localStorage.setItem(`sc.dismiss.${id}`, '1');
    } catch {
      /* ignore */
    }
    force((n) => n + 1);
  };
  const items: { id: string; icon: React.ReactNode; text: string; url?: string; action: string }[] = [];
  if (update && !dismissed(`update-${update.version}`)) {
    items.push({ id: `update-${update.version}`, icon: <Download size={16} />, text: `Sports Caster ${update.version} is available.`, url: update.url, action: 'Get it' });
  }
  const a = config?.announcement;
  if (a && !dismissed(`ann-${a.id}`)) items.push({ id: `ann-${a.id}`, icon: <Megaphone size={16} />, text: a.text, url: a.url, action: 'Learn more' });
  if (!items.length) return null;
  return (
    <div className="notices">
      {items.map((n) => (
        <div className="notice" key={n.id} role="status">
          {n.icon}
          <span className="grow-text">{n.text}</span>
          {n.url && (
            <button className="btn sm" onClick={() => openExternal(n.url!)}>
              {n.action}
            </button>
          )}
          <button className="icon-btn" aria-label="Dismiss" onClick={() => dismiss(n.id)}>
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Layout() {
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => {
    document.querySelector('.main')?.scrollTo({ top: 0 });
  }, [loc.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isRoot = loc.pathname === '/';
  return (
    <div className="shell">
      <aside className="sidebar">
        <Sidebar />
      </aside>

      <div className={`drawer ${drawer ? 'open' : ''}`} aria-hidden={!drawer}>
        <div className="drawer-scrim" onClick={() => setDrawer(false)} />
        <aside className="drawer-panel">
          <button className="icon-btn drawer-close" onClick={() => setDrawer(false)} aria-label="Close menu">
            <X size={20} />
          </button>
          <Sidebar onNavigate={() => setDrawer(false)} />
        </aside>
      </div>

      <div className="main-col">
        <header className="mobile-bar">
          {isRoot ? (
            <button className="icon-btn" onClick={() => setDrawer(true)} aria-label="Open menu">
              <Menu size={22} />
            </button>
          ) : (
            <button className="icon-btn" onClick={() => nav(-1)} aria-label="Back">
              <ChevronLeft size={24} />
            </button>
          )}
          <Brand />
          <button className="icon-btn" onClick={() => nav('/explore')} aria-label="Explorer">
            <Sparkles size={21} />
          </button>
        </header>
        <main className="main">
          <Notices />
          <Outlet />
        </main>
        <nav className="bottom-nav" aria-label="Primary">
          <NavLink to="/" end>
            <Home size={20} />
            <span>Home</span>
          </NavLink>
          {SPORT_GROUPS.map((g) => (
            <NavLink key={g.sport} to={`/sport/${g.sport}`}>
              <span className="emoji">{SPORT_ICON[g.sport]}</span>
              <span>{g.sport === 'football' ? 'Football' : g.label}</span>
            </NavLink>
          ))}
          <NavLink to="/olympics">
            <Medal size={20} />
            <span>Olympics</span>
          </NavLink>
        </nav>
      </div>
    </div>
  );
}
