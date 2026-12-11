import L from 'leaflet';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents, Circle } from 'react-leaflet';
import { CATEGORIES, effectiveStatus } from '../lib/game';
import { geocode, reverseGeocode, type GeocodeResult } from '../lib/geo';
import type { CategoryId, Mission } from '../lib/types';
import { useGeo } from '../state/geo';
import { useUI } from '../state/ui';

export const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
/** Centro inicial quando não há GPS nem missões: visão do Brasil. */
export const FALLBACK_CENTER: [number, number] = [-15.78, -47.93];

export function missionIcon(category: CategoryId, opts: { done?: boolean; selected?: boolean } = {}) {
  const c = CATEGORIES[category];
  return L.divIcon({
    className: '',
    html: `<div class="mission-marker ${opts.done ? 'done' : ''} ${opts.selected ? 'selected' : ''}" style="--c:${c.color}"><div class="pin"></div><div class="emoji">${c.icon}</div></div>`,
    iconSize: [44, 52],
    iconAnchor: [22, 46],
  });
}

const userIcon = L.divIcon({ className: '', html: '<div class="user-marker"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });

export function UserLocationLayer() {
  const { position } = useGeo();
  if (!position) return null;
  return (
    <>
      <Circle center={[position.lat, position.lng]} radius={Math.min(position.accuracy, 300)} pathOptions={{ color: '#22d3ee', weight: 1, fillOpacity: 0.08 }} />
      <Marker position={[position.lat, position.lng]} icon={userIcon} zIndexOffset={1000} keyboard={false} />
    </>
  );
}

export function FlyTo({ target, zoom }: { target: [number, number] | null; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, zoom ?? Math.max(map.getZoom(), 15), { duration: 0.8 });
  }, [target, zoom, map]);
  return null;
}

export function FitMissions({ missions }: { missions: Mission[] }) {
  const map = useMap();
  const { position } = useGeo();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) return;
    const pts: [number, number][] = missions.filter((m) => m.lat != null && m.lng != null).map((m) => [m.lat!, m.lng!]);
    if (position) pts.push([position.lat, position.lng]);
    if (!pts.length) return;
    if (pts.length === 1) map.setView(pts[0], 15);
    else map.fitBounds(L.latLngBounds(pts), { padding: [60, 60], maxZoom: 16 });
    setDone(true);
  }, [missions, position, map, done]);
  return null;
}

export function MissionMarkers({ missions, selectedId, onSelect }: { missions: Mission[]; selectedId?: string | null; onSelect?: (m: Mission) => void }) {
  return (
    <>
      {missions
        .filter((m) => m.lat != null && m.lng != null)
        .map((m) => {
          const s = effectiveStatus(m);
          return (
            <Marker
              key={m.id}
              position={[m.lat!, m.lng!]}
              icon={missionIcon(m.category, { done: s === 'approved' || s === 'expired', selected: m.id === selectedId })}
              title={m.title}
              alt={m.title}
              eventHandlers={{ click: () => onSelect?.(m) }}
              zIndexOffset={m.id === selectedId ? 500 : 0}
            />
          );
        })}
    </>
  );
}

function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export interface PickedLocation {
  name: string | null;
  lat: number;
  lng: number;
}

/** Seletor de local: busca de endereço (Nominatim/OSM), toque no mapa ou GPS. */
export function LocationPicker({ value, onChange, category }: { value: PickedLocation | null; onChange: (v: PickedLocation | null) => void; category: CategoryId }) {
  const geo = useGeo();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [fly, setFly] = useState<[number, number] | null>(null);
  const center = useMemo<[number, number]>(() => (value ? [value.lat, value.lng] : geo.position ? [geo.position.lat, geo.position.lng] : FALLBACK_CENTER), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function search() {
    if (q.trim().length < 3) return ui.toast('Digite um endereço com pelo menos 3 letras.', 'error');
    setSearching(true);
    try {
      const r = await geocode(q.trim());
      setResults(r);
      if (!r.length) ui.toast('Nenhum endereço encontrado.', 'info');
    } catch {
      ui.toast('Busca de endereço indisponível agora. Toque no mapa para marcar o local.', 'error');
    } finally {
      setSearching(false);
    }
  }

  async function pick(lat: number, lng: number, name: string | null) {
    onChange({ lat, lng, name });
    setFly([lat, lng]);
    setResults([]);
    if (!name) {
      const label = await reverseGeocode(lat, lng);
      onChange({ lat, lng, name: label ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
    }
  }

  useEffect(() => {
    if (geo.position && !value && !fly) setFly([geo.position.lat, geo.position.lng]);
  }, [geo.position]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input className="field" placeholder="Buscar endereço ou lugar…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), void search())} aria-label="Buscar endereço" />
        <button type="button" className="btn-cyan shrink-0 !px-3" onClick={search} disabled={searching} aria-label="Buscar">
          {searching ? '…' : '🔎'}
        </button>
      </div>
      {results.length > 0 && (
        <ul className="hud-panel divide-y divide-white/5 overflow-hidden text-sm">
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-white/5" onClick={() => pick(r.lat, r.lng, r.label)}>
                📍 {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="game-map relative h-56 overflow-hidden rounded-xl border border-white/10">
        <MapContainer center={center} zoom={value || geo.position ? 15 : 4} className="h-full w-full" attributionControl>
          <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
          <ClickToPick onPick={(lat, lng) => void pick(lat, lng, null)} />
          <UserLocationLayer />
          <FlyTo target={fly} />
          {value && <Marker position={[value.lat, value.lng]} icon={missionIcon(category, { selected: true })} />}
        </MapContainer>
        <div className="pointer-events-none absolute left-2 top-2 z-[400] rounded-md bg-black/70 px-2 py-1 text-[11px] text-white/80">Toque no mapa para marcar</div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-ghost !py-2 text-xs"
          onClick={() => {
            if (geo.position) void pick(geo.position.lat, geo.position.lng, null);
            else geo.request();
          }}
        >
          {geo.position ? '📍 Usar minha localização' : geo.status === 'requesting' ? 'Aguardando permissão…' : '📡 Ativar GPS'}
        </button>
        {value && (
          <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => onChange(null)}>
            ✕ Remover local
          </button>
        )}
      </div>
      {geo.error && <p className="text-xs text-amber-300">{geo.error}</p>}
      {value && <p className="text-xs text-white/60">📍 {value.name ?? 'Local marcado'}</p>}
    </div>
  );
}
