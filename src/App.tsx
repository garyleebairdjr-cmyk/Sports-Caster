import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './components/Layout';
import { PrefsProvider } from './lib/prefs';
import { ConfigProvider, useRemoteConfig } from './config/remote';
import { Home, SportPage } from './pages/Home';
import { LeagueLayout, LeagueLeaders, LeagueNews, LeagueScores, LeagueStandings, LeagueTeams } from './pages/league';
import { GamePage } from './pages/GamePage';
import { TeamPage } from './pages/TeamPage';
import { PlayerPage } from './pages/PlayerPage';
import { GamesPage, NocPage, OlympicsHome } from './pages/Olympics';
import { ExploreConnect, ExploreHome, ExplorePlayer, ExploreRoster } from './pages/Explore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 30 * 60_000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PrefsProvider>
        <ConfigProvider>
          <HashRouter>
            <AppRoutes />
          </HashRouter>
        </ConfigProvider>
      </PrefsProvider>
    </QueryClientProvider>
  );
}

/** Remounts when a new remote configuration arrives so menus and lists pick it up. */
function AppRoutes() {
  const { revision } = useRemoteConfig();
  return (
    <Routes key={revision}>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="sport/:sport" element={<SportPage />} />
        <Route path="league/:lg" element={<LeagueLayout />}>
          <Route index element={<LeagueScores />} />
          <Route path="standings" element={<LeagueStandings />} />
          <Route path="teams" element={<LeagueTeams />} />
          <Route path="leaders" element={<LeagueLeaders />} />
          <Route path="news" element={<LeagueNews />} />
        </Route>
        <Route path="league/:lg/game/:id" element={<GamePage />} />
        <Route path="league/:lg/team/:id" element={<TeamPage />} />
        <Route path="league/:lg/player/:id" element={<PlayerPage />} />
        <Route path="olympics" element={<OlympicsHome />} />
        <Route path="olympics/:slug" element={<GamesPage />} />
        <Route path="olympics/:slug/noc/:page" element={<NocPage />} />
        <Route path="explore" element={<ExploreHome />} />
        <Route path="explore/player" element={<ExplorePlayer />} />
        <Route path="explore/roster" element={<ExploreRoster />} />
        <Route path="explore/connect" element={<ExploreConnect />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
