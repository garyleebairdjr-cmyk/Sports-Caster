import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Theme = 'system' | 'light' | 'dark';

export interface FavoriteTeam {
  league: string;
  id: string;
  name: string;
  logo?: string;
}

interface Prefs {
  theme: Theme;
  setTheme: (t: Theme) => void;
  favorites: FavoriteTeam[];
  isFavorite: (league: string, id: string) => boolean;
  toggleFavorite: (f: FavoriteTeam) => void;
}

const Ctx = createContext<Prefs | null>(null);

function load<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => load('sc.theme', 'system'));
  const [favorites, setFavorites] = useState<FavoriteTeam[]>(() => load('sc.favorites', []));

  useEffect(() => {
    save('sc.theme', theme);
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => save('sc.favorites', favorites), [favorites]);

  const isFavorite = (league: string, id: string) => favorites.some((f) => f.league === league && f.id === id);
  const toggleFavorite = (t: FavoriteTeam) =>
    setFavorites((f) =>
      f.some((x) => x.league === t.league && x.id === t.id) ? f.filter((x) => !(x.league === t.league && x.id === t.id)) : [...f, t],
    );

  return <Ctx.Provider value={{ theme, setTheme, favorites, isFavorite, toggleFavorite }}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const c = useContext(Ctx);
  if (!c) throw new Error('PrefsProvider missing');
  return c;
}

export function useIsDark() {
  const { theme } = usePrefs();
  const [sysDark, setSysDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const h = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return theme === 'dark' || (theme === 'system' && sysDark);
}
