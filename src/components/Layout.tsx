import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useApp, useData } from '../state/app';

const NAV = [
  { to: '/', label: 'Início', icon: HomeIcon, end: true },
  { to: '/mapa', label: 'Mapa', icon: MapIcon },
  { to: '/missoes', label: 'Missões', icon: TargetIcon },
  { to: '/recompensas', label: 'Prêmios', icon: GiftIcon },
  { to: '/perfil', label: 'Perfil', icon: UserIcon },
];

export function DemoBanner() {
  const { mode } = useApp();
  if (mode !== 'demo') return null;
  return (
    <div className="relative z-10 border-b border-amber-400/30 bg-amber-400/10 px-4 py-1.5 text-center text-[11px] text-amber-100">
      <b>MODO DEMONSTRAÇÃO</b> — Supabase não configurado. Os dados ficam só neste navegador.{' '}
      <Link to="/sobre" className="underline">
        Saiba mais
      </Link>
    </div>
  );
}

export default function Layout() {
  const d = useData();
  const loc = useLocation();
  const unread = d.notifications.filter((n) => !n.read).length;
  const isMap = loc.pathname === '/mapa';
  return (
    <div className={`relative z-[1] mx-auto flex max-w-md flex-col ${isMap ? 'h-dvh overflow-hidden' : 'min-h-full'}`}>
      <DemoBanner />
      <header className="sticky top-0 z-[500] flex items-center justify-between border-b border-white/5 bg-[#07060b]/85 px-4 py-2.5 backdrop-blur-md">
        <Link to="/" className="font-display text-lg font-bold tracking-[0.2em]">
          <span className="neon-text">LOVE</span> <span className="text-white">QUEST</span>
        </Link>
        <Link to="/notificacoes" className="btn-ghost relative h-10 w-10 !p-0" aria-label={`Notificações${unread ? ` (${unread} novas)` : ''}`}>
          <BellIcon />
          {unread > 0 && (
            <span className="font-display absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-pink-500 px-1 text-[10px] font-bold shadow-[0_0_10px_#ff2d95]" data-testid="unread-badge">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Link>
      </header>
      <main key={loc.pathname} className={`page-in flex-1 ${isMap ? 'relative' : 'px-4 pb-28 pt-4'}`}>
        <Outlet />
      </main>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-[600] mx-auto max-w-md border-t border-white/8 bg-[#0b0a12]/95 backdrop-blur-md" aria-label="Navegação principal">
        <ul className="grid grid-cols-5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={({ isActive }) => `tap group flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold uppercase tracking-wider transition ${isActive ? 'text-pink-400' : 'text-white/45 hover:text-white/80'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`grid h-8 w-12 place-items-center rounded-lg transition ${isActive ? 'bg-pink-500/15 shadow-[0_0_14px_rgba(255,45,149,0.35)]' : ''}`}>
                      <Icon />
                    </span>
                    <span className="font-display">{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

const svg = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
function HomeIcon() {
  return (
    <svg {...svg}>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
      <path d="M10 19.5v-5h4v5" />
    </svg>
  );
}
function MapIcon() {
  return (
    <svg {...svg}>
      <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  );
}
function TargetIcon() {
  return (
    <svg {...svg}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
    </svg>
  );
}
function GiftIcon() {
  return (
    <svg {...svg}>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8h14v-8M12 8v12" />
      <path d="M12 8C10 4 6.5 4.5 7 7c.3 1.3 2.5 1 5 1 2.5 0 4.7.3 5-1 .5-2.5-3-3-5 1Z" />
    </svg>
  );
}
function UserIcon() {
  return (
    <svg {...svg}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20.5c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </svg>
  );
}
function BellIcon() {
  return (
    <svg {...svg}>
      <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15Z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}
