import { Link } from 'react-router-dom';
import { CATEGORIES, DIFFICULTIES, effectiveStatus, firstName, STATUS } from '../lib/game';
import { formatDistance, haversineKm } from '../lib/geo';
import type { Mission } from '../lib/types';
import { useData } from '../state/app';
import { useGeo } from '../state/geo';
import { timeLeft } from './ui';

export function StatusChip({ m }: { m: Mission }) {
  const s = STATUS[effectiveStatus(m)];
  return (
    <span className="chip" style={{ color: s.color, borderColor: `${s.color}66`, background: `${s.color}14` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

export function useDistance(m: Pick<Mission, 'lat' | 'lng'>) {
  const geo = useGeo();
  if (m.lat == null || m.lng == null) return { text: 'sem local', km: null as number | null };
  if (!geo.position) return { text: 'ative o GPS', km: null };
  const km = haversineKm(geo.position, { lat: m.lat, lng: m.lng });
  return { text: formatDistance(km), km };
}

export function MissionCard({ m }: { m: Mission }) {
  const d = useData();
  const cat = CATEGORIES[m.category];
  const status = effectiveStatus(m);
  const dist = useDistance(m);
  const who = m.assigned_to === d.me.id ? 'Você' : firstName(d.partner?.name);
  const from = m.created_by === d.me.id ? 'você' : firstName(d.partner?.name);
  const left = status === 'new' || status === 'in_progress' ? timeLeft(m.deadline) : null;
  const needsMe = (status === 'completed' && m.assigned_to !== d.me.id) || ((status === 'new' || status === 'in_progress') && m.assigned_to === d.me.id);
  return (
    <Link to={`/missoes/${m.id}`} className={`hud-panel tap group block overflow-hidden transition hover:border-pink-500/50 ${status === 'expired' ? 'opacity-60' : ''}`} data-testid="mission-card">
      <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${cat.color}, transparent)` }} />
      <div className="flex gap-3 p-3.5">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl" style={{ background: `${cat.color}1f`, boxShadow: `inset 0 0 0 1px ${cat.color}55` }}>
          {cat.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display line-clamp-2 text-[15px] font-bold uppercase leading-tight tracking-wide">{m.title}</h3>
            {needsMe && <span className="blink mt-1 h-2 w-2 shrink-0 rounded-full bg-pink-500 shadow-[0_0_8px_#ff2d95]" title="Aguardando você" />}
          </div>
          {m.description && <p className="mt-0.5 line-clamp-2 text-sm text-white/60">{m.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusChip m={m} />
            <span className="chip text-cyan-200">⚡ {m.xp} XP</span>
            <span className="chip text-amber-200">🪙 {m.points}</span>
            {m.hearts > 0 && <span className="chip text-pink-200">❤️ {m.hearts}</span>}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/50">
            <span>👤 {who}</span>
            <span>📍 {dist.text}</span>
            <span>{'★'.repeat(DIFFICULTIES[m.difficulty].stars)}</span>
            {left && <span className={left.includes('min') ? 'text-pink-300' : ''}>⏱ {left}</span>}
            <span className="ml-auto text-white/35">de {from}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
