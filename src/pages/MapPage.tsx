import { useMemo, useState } from 'react';
import { MapContainer, TileLayer, ZoomControl } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { FALLBACK_CENTER, FitMissions, FlyTo, MissionMarkers, TILE_ATTR, TILE_URL, UserLocationLayer } from '../components/maps';
import { StatusChip, useDistance } from '../components/MissionCard';
import { CATEGORIES, CATEGORY_IDS, effectiveStatus, firstName, isActive } from '../lib/game';
import { directionsUrl, haversineKm } from '../lib/geo';
import type { CategoryId, Mission } from '../lib/types';
import { openExternal } from '../lib/native';
import { useData } from '../state/app';
import { useGeo } from '../state/geo';

export default function MapPage() {
  const d = useData();
  const geo = useGeo();
  const [onlyActive, setOnlyActive] = useState(true);
  const [cat, setCat] = useState<CategoryId | null>(null);
  const [selected, setSelected] = useState<Mission | null>(null);
  const [fly, setFly] = useState<[number, number] | null>(null);
  const [showLegend, setShowLegend] = useState(false);

  const visible = useMemo(
    () => d.missions.filter((m) => (!onlyActive || isActive(m)) && (!cat || m.category === cat)),
    [d.missions, onlyActive, cat],
  );
  const located = visible.filter((m) => m.lat != null && m.lng != null);
  const nearest = useMemo(() => {
    if (!geo.position) return null;
    return [...located].sort((a, b) => haversineKm(geo.position!, { lat: a.lat!, lng: a.lng! }) - haversineKm(geo.position!, { lat: b.lat!, lng: b.lng! }))[0] ?? null;
  }, [located, geo.position]);
  const sel = selected ? d.missions.find((m) => m.id === selected.id) ?? null : null;

  return (
    <div className="absolute inset-0 bottom-[68px]">
      <div className="game-map absolute inset-0">
        <MapContainer center={FALLBACK_CENTER} zoom={4} className="h-full w-full" zoomControl={false}>
          <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
          {!sel && <ZoomControl position="bottomright" />}
          <FitMissions missions={located} />
          <FlyTo target={fly} />
          <UserLocationLayer />
          <MissionMarkers missions={located} selectedId={sel?.id} onSelect={(m) => setSelected(m)} />
        </MapContainer>
      </div>

      {/* HUD superior */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[450] space-y-2 p-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hud-panel flex-1 px-3 py-2">
            <div className="font-display text-[10px] tracking-[0.25em] text-white/50">MAPA DE MISSÕES</div>
            <div className="text-sm font-semibold" data-testid="map-count">
              {located.length} no mapa{visible.length - located.length > 0 ? ` · ${visible.length - located.length} sem local` : ''}
            </div>
          </div>
          <button className={`hud-panel tap h-12 px-3 text-xs font-semibold ${onlyActive ? 'text-cyan-200' : 'text-white/60'}`} onClick={() => setOnlyActive((v) => !v)} aria-pressed={onlyActive}>
            {onlyActive ? 'Ativas' : 'Todas'}
          </button>
          <button className="hud-panel tap h-12 w-12 text-lg" onClick={() => setShowLegend((v) => !v)} aria-label="Filtrar por categoria" aria-expanded={showLegend}>
            {cat ? CATEGORIES[cat].icon : '🎛️'}
          </button>
        </div>
        {showLegend && (
          <div className="pointer-events-auto hud-panel page-in grid grid-cols-2 gap-1 p-2 text-xs">
            <button className={`rounded-lg px-2 py-1.5 text-left ${!cat ? 'bg-white/10' : ''}`} onClick={() => setCat(null)}>
              ✨ Todas
            </button>
            {CATEGORY_IDS.map((c) => (
              <button key={c} className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left ${cat === c ? 'bg-white/10' : ''}`} onClick={() => setCat(cat === c ? null : c)}>
                <span className="h-2 w-2 rounded-full" style={{ background: CATEGORIES[c].color, boxShadow: `0 0 6px ${CATEGORIES[c].color}` }} />
                {CATEGORIES[c].icon} {CATEGORIES[c].label}
              </button>
            ))}
          </div>
        )}
        {geo.status !== 'granted' && (
          <div className="pointer-events-auto hud-panel flex items-center gap-3 p-3 text-sm">
            <span className="text-2xl">📡</span>
            <div className="flex-1">
              <div className="font-semibold">{geo.status === 'denied' ? 'Localização bloqueada' : 'Ver sua posição e distâncias'}</div>
              <div className="text-xs text-white/55">{geo.status === 'denied' ? 'Libere a localização nas configurações do navegador.' : geo.status === 'unavailable' ? 'Este dispositivo não oferece GPS.' : 'Usamos o GPS só depois da sua autorização.'}</div>
            </div>
            {geo.status !== 'denied' && geo.status !== 'unavailable' && (
              <button className="btn-cyan !px-3 !py-2 text-xs" onClick={geo.request} disabled={geo.status === 'requesting'}>
                {geo.status === 'requesting' ? '…' : 'Ativar'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* botões flutuantes */}
      <div className="absolute right-3 z-[450] flex flex-col gap-2" style={{ bottom: sel ? 200 : 96 }}>
        {geo.position && (
          <button className="hud-panel tap grid h-12 w-12 place-items-center text-lg" onClick={() => setFly([geo.position!.lat, geo.position!.lng])} aria-label="Centralizar em mim">
            🎯
          </button>
        )}
        {nearest && (
          <button
            className="hud-panel tap grid h-12 w-12 place-items-center text-lg"
            onClick={() => {
              setSelected(nearest);
              setFly([nearest.lat!, nearest.lng!]);
            }}
            aria-label="Missão mais próxima"
            title="Missão mais próxima"
          >
            🧲
          </button>
        )}
      </div>

      {located.length === 0 && !sel && (
        <div className="absolute inset-x-3 bottom-3 z-[450] hud-panel p-4 text-center text-sm text-white/70">
          Nenhuma missão com local {onlyActive ? 'ativa ' : ''}ainda.{' '}
          {d.partner && (
            <Link to="/missoes/nova" className="text-pink-300 underline">
              Criar missão com local
            </Link>
          )}
        </div>
      )}

      {sel && <SelectedCard m={sel} onClose={() => setSelected(null)} meId={d.me.id} partnerName={d.partner?.name} />}
    </div>
  );
}

function SelectedCard({ m, onClose, meId, partnerName }: { m: Mission; onClose: () => void; meId: string; partnerName?: string }) {
  const cat = CATEGORIES[m.category];
  const dist = useDistance(m);
  const s = effectiveStatus(m);
  return (
    <div className="page-in absolute inset-x-3 bottom-3 z-[460] hud-panel hud-corner p-4" role="dialog" aria-label={`Missão ${m.title}`}>
      <button className="absolute right-2 top-2 h-8 w-8 text-white/50" onClick={onClose} aria-label="Fechar">
        ✕
      </button>
      <div className="flex gap-3">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl" style={{ background: `${cat.color}22`, boxShadow: `inset 0 0 0 1px ${cat.color}66` }}>
          {cat.icon}
        </div>
        <div className="min-w-0 flex-1 pr-6">
          <h3 className="font-display truncate font-bold uppercase">{m.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            <StatusChip m={m} />
            <span className="chip text-cyan-200">📍 {dist.text}</span>
            <span className="chip text-amber-200">⚡ {m.xp} XP · 🪙 {m.points}</span>
          </div>
          <p className="mt-1.5 truncate text-xs text-white/50">
            👤 {m.assigned_to === meId ? 'Você' : firstName(partnerName)} {m.location_name ? `· ${m.location_name}` : ''}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to={`/missoes/${m.id}`} className="btn-primary !py-2.5 text-xs">
          Ver missão
        </Link>
        <a href={directionsUrl(m.lat!, m.lng!)} onClick={(e) => { e.preventDefault(); openExternal(directionsUrl(m.lat!, m.lng!)); }} rel="noreferrer" className={`btn-cyan !py-2.5 text-xs ${s === 'approved' ? 'opacity-60' : ''}`}>
          🧭 Navegar
        </a>
      </div>
    </div>
  );
}
