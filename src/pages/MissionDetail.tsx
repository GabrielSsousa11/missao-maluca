import { useState } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MissionMarkers, TILE_ATTR, TILE_URL, UserLocationLayer } from '../components/maps';
import { StatusChip, useDistance } from '../components/MissionCard';
import { Avatar, Empty, formatDateTime, PageHeader, Sheet, timeLeft } from '../components/ui';
import { CATEGORIES, DIFFICULTIES, effectiveStatus, firstName } from '../lib/game';
import { directionsUrl, osmUrl } from '../lib/geo';
import { openExternal } from '../lib/native';
import { useApp, useData } from '../state/app';
import { useGeo } from '../state/geo';

export default function MissionDetail() {
  const { id } = useParams();
  const d = useData();
  const app = useApp();
  const geo = useGeo();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<null | 'complete' | 'reject' | 'delete'>(null);
  const [note, setNote] = useState('');
  const m = d.missions.find((x) => x.id === id);
  const dist = useDistance(m ?? { lat: null, lng: null });

  if (!m) {
    return (
      <div>
        <PageHeader title="Missão" back />
        <Empty icon="🕵️" title="Missão não encontrada" text="Ela pode ter sido cancelada." action={<Link to="/missoes" className="btn-ghost text-xs">Ver missões</Link>} />
      </div>
    );
  }

  const cat = CATEGORIES[m.category];
  const s = effectiveStatus(m);
  const iAmHero = m.assigned_to === d.me.id;
  const iAmApprover = !iAmHero;
  const hero = iAmHero ? d.me : d.partner;
  const creator = m.created_by === d.me.id ? d.me : d.partner;
  const left = s === 'new' || s === 'in_progress' ? timeLeft(m.deadline) : null;

  async function act(action: 'start' | 'complete' | 'approve' | 'reject', n?: string) {
    setBusy(true);
    const ok = await app.missionAction(m!.id, action, n);
    setBusy(false);
    if (ok) {
      setSheet(null);
      setNote('');
    }
  }

  return (
    <div className="space-y-4 pb-4">
      <PageHeader title="Missão" back right={<StatusChip m={m} />} />

      <section className="hud-panel hud-corner overflow-hidden">
        <div className="relative p-5" style={{ background: `radial-gradient(500px 200px at 0% 0%, ${cat.color}33, transparent 70%)` }}>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest" style={{ color: cat.color }}>
            <span className="text-lg">{cat.icon}</span>
            <span className="font-display">{cat.label}</span>
            <span className="ml-auto text-amber-300" title={DIFFICULTIES[m.difficulty].label}>
              {'★'.repeat(DIFFICULTIES[m.difficulty].stars)}
              <span className="text-white/20">{'★'.repeat(4 - DIFFICULTIES[m.difficulty].stars)}</span>
            </span>
          </div>
          <h1 className="font-display mt-2 text-3xl font-bold uppercase leading-tight tracking-wide" data-testid="mission-title">
            {m.title}
          </h1>
          {m.description && <p className="mt-2 whitespace-pre-wrap text-white/75">{m.description}</p>}
        </div>
        {m.photo_url && <img src={m.photo_url} alt="Foto de referência" className="max-h-72 w-full border-t border-white/10 object-cover" />}
        <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 text-center">
          <div className="py-3">
            <div className="font-display text-xl font-bold text-cyan-300">{m.xp}</div>
            <div className="text-[10px] tracking-widest text-white/50">XP</div>
          </div>
          <div className="py-3">
            <div className="font-display text-xl font-bold text-amber-300">{m.points}</div>
            <div className="text-[10px] tracking-widest text-white/50">PONTOS</div>
          </div>
          <div className="py-3">
            <div className="font-display text-xl font-bold text-pink-300">{m.hearts}</div>
            <div className="text-[10px] tracking-widest text-white/50">CORAÇÕES</div>
          </div>
        </div>
      </section>

      <section className="hud-panel divide-y divide-white/5 text-sm">
        <Row label="Responsável">
          <span className="flex items-center gap-2">
            <Avatar name={hero?.name} url={hero?.avatar_url} size={24} ring="none" /> {iAmHero ? 'Você' : hero?.name}
          </span>
        </Row>
        <Row label="Criada por">{m.created_by === d.me.id ? 'Você' : creator?.name}</Row>
        <Row label="Dificuldade">{DIFFICULTIES[m.difficulty].label}</Row>
        <Row label="Prazo">
          {m.deadline ? (
            <span>
              {formatDateTime(m.deadline)} {left && <span className="text-pink-300">· {left}</span>}
            </span>
          ) : (
            'Sem prazo'
          )}
        </Row>
        {m.completed_at && <Row label="Concluída em">{formatDateTime(m.completed_at)}</Row>}
        {m.approved_at && <Row label="Aprovada em">{formatDateTime(m.approved_at)}</Row>}
        {m.review_note && <Row label={s === 'in_progress' ? 'Pedido de ajuste' : 'Observação'}>{m.review_note}</Row>}
      </section>

      {m.lat != null && m.lng != null ? (
        <section className="hud-panel overflow-hidden">
          <div className="game-map h-44">
            <MapContainer center={[m.lat, m.lng]} zoom={15} className="h-full w-full" zoomControl={false} dragging={false} scrollWheelZoom={false} doubleClickZoom={false} touchZoom={false}>
              <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
              <MissionMarkers missions={[m]} selectedId={m.id} />
              <UserLocationLayer />
            </MapContainer>
          </div>
          <div className="space-y-3 p-4">
            <p className="text-sm text-white/70">📍 {m.location_name ?? 'Local marcado no mapa'}</p>
            <p className="text-xs text-white/50">
              Distância: <b className="text-cyan-300">{dist.text}</b>
              {!geo.position && (
                <button className="ml-2 text-cyan-300 underline" onClick={geo.request}>
                  ativar localização
                </button>
              )}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <a className="btn-cyan !py-2.5 text-xs" href={directionsUrl(m.lat, m.lng)} onClick={(e) => { e.preventDefault(); openExternal(directionsUrl(m.lat!, m.lng!)); }} rel="noreferrer">
                🧭 Navegar
              </a>
              <a className="btn-ghost !py-2.5 text-xs" href={osmUrl(m.lat, m.lng)} onClick={(e) => { e.preventDefault(); openExternal(osmUrl(m.lat!, m.lng!)); }} rel="noreferrer">
                Ver no OSM
              </a>
            </div>
          </div>
        </section>
      ) : (
        <p className="text-center text-xs text-white/40">Esta missão não tem local no mapa.</p>
      )}

      {/* Ações conforme o papel de cada um */}
      <section className="space-y-2">
        {iAmHero && s === 'new' && (
          <>
            <button className="btn-primary w-full" disabled={busy} onClick={() => act('start')}>
              ▶ Aceitar missão
            </button>
            <button className="btn-ghost w-full" disabled={busy} onClick={() => setSheet('complete')}>
              Já concluí
            </button>
          </>
        )}
        {iAmHero && s === 'in_progress' && (
          <button className="btn-primary w-full" disabled={busy} onClick={() => setSheet('complete')}>
            ✅ Concluir missão
          </button>
        )}
        {iAmHero && s === 'completed' && <Info>⏳ Aguardando {firstName(d.partner?.name)} confirmar a conclusão.</Info>}
        {iAmApprover && s === 'completed' && (
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => setSheet('reject')}>
              ↩ Devolver
            </button>
            <button className="btn-primary" disabled={busy} onClick={() => act('approve')}>
              🏆 Aprovar
            </button>
          </div>
        )}
        {iAmApprover && (s === 'new' || s === 'in_progress') && <Info>🎮 {firstName(hero?.name)} {s === 'new' ? 'ainda não aceitou' : 'está em missão'}. Você será avisado quando terminar.</Info>}
        {s === 'approved' && <Info>🏆 Missão aprovada! Recompensa entregue a {iAmHero ? 'você' : firstName(hero?.name)}.</Info>}
        {s === 'expired' && <Info>⌛ O prazo desta missão acabou.</Info>}
        {m.created_by === d.me.id && s !== 'approved' && (
          <button className="w-full py-2 text-xs text-red-300/80 underline" onClick={() => setSheet('delete')}>
            Cancelar missão
          </button>
        )}
      </section>

      <Sheet open={sheet === 'complete'} onClose={() => setSheet(null)} title="Concluir missão">
        <p className="mb-3 text-sm text-white/60">{firstName(d.partner?.name)} vai confirmar e liberar sua recompensa.</p>
        <label className="label" htmlFor="note">
          Recado (opcional)
        </label>
        <textarea id="note" className="field min-h-24" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: Café entregue com chantilly extra 😘" />
        <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => act('complete', note)}>
          ✅ Marcar como concluída
        </button>
      </Sheet>
      <Sheet open={sheet === 'reject'} onClose={() => setSheet(null)} title="Devolver missão">
        <label className="label" htmlFor="reject-note">
          O que falta?
        </label>
        <textarea id="reject-note" className="field min-h-24" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: Era café GELADO 😅" />
        <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => act('reject', note)}>
          ↩ Devolver para ajustes
        </button>
      </Sheet>
      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)} title="Cancelar missão?">
        <p className="mb-4 text-sm text-white/60">A missão "{m.title}" será removida para os dois.</p>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost" onClick={() => setSheet(null)}>
            Voltar
          </button>
          <button
            className="btn-primary !bg-none !bg-red-600"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await app.deleteMission(m.id);
              setBusy(false);
              if (ok) nav('/missoes', { replace: true });
            }}
          >
            Cancelar missão
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <span className="text-white/50">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

function Info({ children }: { children: React.ReactNode }) {
  return <div className="hud-panel px-4 py-3 text-center text-sm text-white/70">{children}</div>;
}
