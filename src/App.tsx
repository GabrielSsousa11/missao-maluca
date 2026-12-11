import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import Layout from './components/Layout';
import AboutPage from './pages/About';
import AuthPage from './pages/Auth';
import CoupleSetup from './pages/CoupleSetup';
import Dashboard from './pages/Dashboard';
import MapPage from './pages/MapPage';
import MissionDetail from './pages/MissionDetail';
import MissionsPage from './pages/Missions';
import NewMission from './pages/NewMission';
import NotificationsPage from './pages/Notifications';
import ProfilePage from './pages/Profile';
import RewardsPage from './pages/Rewards';
import { AppProvider, useApp } from './state/app';
import { GeoProvider } from './state/geo';
import { UIProvider } from './state/ui';

export const PENDING_INVITE_KEY = 'lq.pendingInvite';

function InviteCapture() {
  const { code } = useParams();
  useEffect(() => {
    if (code) sessionStorage.setItem(PENDING_INVITE_KEY, code.toUpperCase());
  }, [code]);
  return <Navigate to="/" replace />;
}

function Splash() {
  return (
    <div className="relative z-[1] grid min-h-full place-items-center">
      <div className="text-center">
        <div className="font-display blink text-3xl font-bold tracking-[0.3em]">
          <span className="neon-text">LOVE</span> QUEST
        </div>
        <p className="mt-2 text-xs tracking-[0.3em] text-white/40">CARREGANDO…</p>
      </div>
    </div>
  );
}

function Gate() {
  const { status, data } = useApp();
  if (status === 'loading') return <Splash />;
  return (
    <Routes>
      <Route path="/convite/:code" element={<InviteCapture />} />
      <Route path="/sobre" element={<AboutPage />} />
      {status === 'signedOut' || !data ? (
        <Route path="*" element={<AuthPage />} />
      ) : !data.couple ? (
        <Route path="*" element={<CoupleSetup />} />
      ) : (
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="mapa" element={<MapPage />} />
          <Route path="missoes" element={<MissionsPage />} />
          <Route path="missoes/nova" element={<NewMission />} />
          <Route path="missoes/:id" element={<MissionDetail />} />
          <Route path="recompensas" element={<RewardsPage />} />
          <Route path="perfil" element={<ProfilePage />} />
          <Route path="notificacoes" element={<NotificationsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      )}
    </Routes>
  );
}

export default function App() {
  return (
    <HashRouter>
      <UIProvider>
        <GeoProvider>
          <AppProvider>
            <Gate />
          </AppProvider>
        </GeoProvider>
      </UIProvider>
    </HashRouter>
  );
}
