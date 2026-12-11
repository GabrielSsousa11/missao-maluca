import { Link } from 'react-router-dom';
import { InviteCard } from '../components/InviteCard';
import { MissionCard } from '../components/MissionCard';
import { Avatar, Empty, LevelBadge, StatTile, XPBar } from '../components/ui';
import { effectiveStatus, firstName, greeting, isActive } from '../lib/game';
import { useData } from '../state/app';

export default function Dashboard() {
  const d = useData();
  const now = Date.now();
  const mine = d.missions.filter((m) => m.assigned_to === d.me.id);
  const done = mine.filter((m) => m.status === 'approved').length;
  const pending = mine.filter((m) => isActive(m, now)).length;
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);
  // Missões ativas que envolvem você: as que você precisa fazer e as que você precisa aprovar.
  const today = d.missions
    .filter((m) => {
      const s = effectiveStatus(m, now);
      return (s === 'new' || s === 'in_progress') ? m.assigned_to === d.me.id || m.created_by === d.me.id : s === 'completed';
    })
    .sort((a, b) => (a.deadline ? new Date(a.deadline).getTime() : Infinity) - (b.deadline ? new Date(b.deadline).getTime() : Infinity));
  const dueToday = today.filter((m) => m.deadline && new Date(m.deadline) <= endOfDay).length;
  const toApprove = d.missions.filter((m) => m.status === 'completed' && m.assigned_to !== d.me.id).length;

  return (
    <div className="stagger space-y-5">
      <section className="hud-panel hud-corner overflow-hidden p-4">
        <div className="flex items-center gap-4">
          <div className="flex -space-x-3">
            <Avatar name={d.me.name} url={d.me.avatar_url} size={58} />
            {d.partner ? <Avatar name={d.partner.name} url={d.partner.avatar_url} size={58} ring="cyan" /> : <div className="grid h-[58px] w-[58px] place-items-center rounded-full border-2 border-dashed border-white/25 bg-black/50 text-xl">?</div>}
          </div>
          <div className="min-w-0">
            <p className="font-display text-[11px] tracking-[0.25em] text-white/50">{greeting().toUpperCase()},</p>
            <h1 className="font-display truncate text-xl font-bold" data-testid="greeting">
              {firstName(d.me.name)} {d.partner ? <span className="text-white/40">&</span> : null} {d.partner ? firstName(d.partner.name) : ''}
            </h1>
            <p className="text-xs text-white/50">{d.couple?.name || (d.partner ? 'Dupla em missão 💞' : 'Aguardando seu parceiro…')}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <LevelBadge xp={d.me.xp} />
          <Link to="/perfil" className="text-xs text-cyan-300 underline-offset-2 hover:underline">
            ver perfil →
          </Link>
        </div>
        <div className="mt-3">
          <XPBar xp={d.me.xp} />
        </div>
      </section>

      <section className="grid grid-cols-4 gap-2">
        <StatTile icon="🪙" value={d.me.points} label="Pontos" color="text-amber-300" to="/recompensas" />
        <StatTile icon="❤️" value={d.me.hearts} label="Corações" color="text-pink-300" to="/recompensas" />
        <StatTile icon="🏆" value={done} label="Feitas" color="text-emerald-300" to="/missoes?f=done" />
        <StatTile icon="⏳" value={pending} label="Pendentes" color="text-cyan-300" to="/missoes?f=todo" />
      </section>

      {!d.partner && <InviteCard />}

      <section className="grid grid-cols-2 gap-3">
        <Link to="/mapa" className="btn-cyan">
          🗺️ Abrir mapa
        </Link>
        {d.partner ? (
          <Link to="/missoes/nova" className="btn-primary">
            ＋ Nova missão
          </Link>
        ) : (
          <button className="btn-primary" disabled title="Convide seu parceiro primeiro">
            ＋ Nova missão
          </button>
        )}
      </section>

      {toApprove > 0 && (
        <Link to="/missoes?f=review" className="hud-panel tap flex items-center gap-3 border-amber-400/40 p-3 text-sm">
          <span className="text-2xl">✅</span>
          <span className="flex-1">
            <b className="text-amber-200">{toApprove}</b> {toApprove === 1 ? 'missão aguarda' : 'missões aguardam'} sua aprovação
          </span>
          <span className="text-white/40">→</span>
        </Link>
      )}

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="section-title">Missões de hoje</h2>
          <span className="text-xs text-white/45">{dueToday > 0 ? `${dueToday} vencem hoje` : `${today.length} ativas`}</span>
        </div>
        {today.length === 0 ? (
          <Empty
            icon="🎮"
            title="Nenhuma missão ativa"
            text={d.partner ? `Crie uma missão para ${firstName(d.partner.name)} e comece o jogo!` : 'Assim que seu parceiro entrar, as missões aparecem aqui.'}
            action={
              d.partner ? (
                <Link to="/missoes/nova" className="btn-primary !py-2.5 text-xs">
                  Criar missão
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="stagger space-y-3">
            {today.slice(0, 6).map((m) => (
              <MissionCard key={m.id} m={m} />
            ))}
            {today.length > 6 && (
              <Link to="/missoes" className="btn-ghost w-full text-xs">
                Ver todas ({today.length})
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
