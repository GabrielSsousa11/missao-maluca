import { useState, type FormEvent } from 'react';
import { Avatar, Empty, PageHeader, Sheet, Stepper, timeAgo } from '../components/ui';
import { firstName, REWARD_TEMPLATES } from '../lib/game';
import { useApp, useData } from '../state/app';

const ICONS = ['🎁', '🎬', '💆', '🍷', '🌃', '🍫', '☕', '🛍️', '🎮', '🏖️', '💐', '🍕', '😴', '🎤', '🧁', '🎟️'];

export default function RewardsPage() {
  const d = useData();
  const app = useApp();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [tab, setTab] = useState<'catalog' | 'redeemed' | 'history'>('catalog');
  const pendingForMe = d.redemptions.filter((r) => r.user_id !== d.me.id && r.status === 'pending');
  const toConfirm = d.rewards.find((r) => r.id === confirm);
  const nameOf = (id: string) => (id === d.me.id ? 'Você' : firstName(d.partner?.name));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Recompensas"
        subtitle="Troque seus pontos por prêmios"
        right={
          <button className="btn-primary !px-3 !py-2 text-xs" onClick={() => setOpen(true)}>
            ＋ Prêmio
          </button>
        }
      />

      <section className="hud-panel hud-corner grid grid-cols-2 divide-x divide-white/10 p-4 text-center">
        <div>
          <div className="font-display text-3xl font-bold text-amber-300" data-testid="points-balance">
            {d.me.points}
          </div>
          <div className="text-[10px] tracking-[0.25em] text-white/50">🪙 PONTOS</div>
        </div>
        <div>
          <div className="font-display text-3xl font-bold text-pink-300">{d.me.hearts}</div>
          <div className="text-[10px] tracking-[0.25em] text-white/50">❤️ CORAÇÕES</div>
        </div>
      </section>

      {pendingForMe.length > 0 && (
        <section className="space-y-2">
          <h2 className="section-title">Para você entregar</h2>
          {pendingForMe.map((r) => (
            <div key={r.id} className="hud-panel flex items-center gap-3 border-amber-400/40 p-3">
              <span className="text-2xl">{r.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{r.title}</div>
                <div className="text-xs text-white/50">
                  {firstName(d.partner?.name)} resgatou {timeAgo(r.created_at)}
                </div>
              </div>
              <button className="btn-cyan !px-3 !py-2 text-xs" onClick={() => app.deliverRedemption(r.id)}>
                Entregue ✓
              </button>
            </div>
          ))}
        </section>
      )}

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/40 p-1" role="tablist">
        {(
          [
            ['catalog', 'Catálogo'],
            ['redeemed', 'Resgates'],
            ['history', 'Extrato'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`font-display rounded-lg py-2 text-xs font-semibold uppercase tracking-wider ${tab === id ? 'bg-white/10 text-white' : 'text-white/50'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'catalog' &&
        (d.rewards.length === 0 ? (
          <Empty icon="🎁" title="Nenhum prêmio cadastrado" text="Cadastrem prêmios que podem ser trocados por pontos e corações." action={<button className="btn-primary text-xs" onClick={() => setOpen(true)}>Cadastrar prêmio</button>} />
        ) : (
          <div className="stagger grid grid-cols-2 gap-3">
            {[...d.rewards]
              .sort((a, b) => a.cost_points - b.cost_points)
              .map((r) => {
                const can = d.me.points >= r.cost_points && d.me.hearts >= r.cost_hearts;
                const pct = Math.min(1, r.cost_points ? d.me.points / r.cost_points : 1);
                return (
                  <div key={r.id} className={`hud-panel flex flex-col p-3 ${can ? 'border-pink-500/50 shadow-[0_0_18px_-6px_rgba(255,45,149,0.6)]' : ''}`} data-testid="reward-card">
                    <div className="flex items-start justify-between">
                      <span className="text-3xl">{r.icon}</span>
                      <span className="text-[10px] text-white/35">por {nameOf(r.created_by)}</span>
                    </div>
                    <div className="font-display mt-2 line-clamp-2 min-h-[2.5em] text-sm font-bold leading-tight">{r.title}</div>
                    {r.description && <p className="mt-1 line-clamp-2 text-xs text-white/50">{r.description}</p>}
                    <div className="mt-2 text-xs">
                      <span className="text-amber-300">🪙 {r.cost_points}</span>
                      {r.cost_hearts > 0 && <span className="ml-2 text-pink-300">❤️ {r.cost_hearts}</span>}
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-pink-500" style={{ width: `${pct * 100}%` }} />
                    </div>
                    <div className="mt-3 flex gap-1.5">
                      <button className={`${can ? 'btn-primary' : 'btn-ghost'} flex-1 !px-2 !py-2 text-[11px]`} disabled={!can} onClick={() => setConfirm(r.id)}>
                        {can ? 'Resgatar' : '🔒 Bloqueado'}
                      </button>
                      <button
                        className="btn-ghost !px-2.5 !py-2 text-[11px]"
                        aria-label={`Remover ${r.title}`}
                        onClick={() => {
                          if (window.confirm(`Remover o prêmio "${r.title}"?`)) void app.deleteReward(r.id);
                        }}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        ))}

      {tab === 'redeemed' &&
        (d.redemptions.length === 0 ? (
          <Empty icon="🧾" title="Nenhum resgate ainda" />
        ) : (
          <div className="space-y-2">
            {d.redemptions
              .slice()
              .sort((a, b) => b.created_at.localeCompare(a.created_at))
              .map((r) => (
                <div key={r.id} className="hud-panel flex items-center gap-3 p-3">
                  <span className="text-2xl">{r.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{r.title}</div>
                    <div className="text-xs text-white/50">
                      {nameOf(r.user_id)} · {timeAgo(r.created_at)} · 🪙 {r.cost_points}
                    </div>
                  </div>
                  <span className={`chip ${r.status === 'delivered' ? 'text-emerald-300' : 'text-amber-300'}`}>{r.status === 'delivered' ? 'Entregue' : 'A entregar'}</span>
                </div>
              ))}
          </div>
        ))}

      {tab === 'history' &&
        (d.scoreEvents.length === 0 ? (
          <Empty icon="📈" title="Sem movimentações" text="Conclua missões para ganhar XP, pontos e corações." />
        ) : (
          <div className="hud-panel divide-y divide-white/5">
            {d.scoreEvents
              .slice()
              .sort((a, b) => b.created_at.localeCompare(a.created_at))
              .map((e) => {
                const who = e.user_id === d.me.id ? d.me : d.partner;
                return (
                  <div key={e.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <Avatar name={who?.name} url={who?.avatar_url} size={28} ring="none" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{e.reason}</div>
                      <div className="text-[11px] text-white/40">
                        {nameOf(e.user_id)} · {timeAgo(e.created_at)}
                      </div>
                    </div>
                    <div className="text-right text-xs font-semibold">
                      {e.xp !== 0 && <div className="text-cyan-300">+{e.xp} XP</div>}
                      {e.points !== 0 && <div className={e.points > 0 ? 'text-amber-300' : 'text-red-300'}>{e.points > 0 ? '+' : ''}{e.points} 🪙</div>}
                      {e.hearts !== 0 && <div className={e.hearts > 0 ? 'text-pink-300' : 'text-red-300'}>{e.hearts > 0 ? '+' : ''}{e.hearts} ❤️</div>}
                    </div>
                  </div>
                );
              })}
          </div>
        ))}

      <Sheet open={!!toConfirm} onClose={() => setConfirm(null)} title="Resgatar prêmio?">
        {toConfirm && (
          <>
            <div className="mb-4 text-center">
              <div className="text-5xl">{toConfirm.icon}</div>
              <div className="font-display mt-2 text-lg font-bold">{toConfirm.title}</div>
              <p className="text-sm text-white/55">
                Custa 🪙 {toConfirm.cost_points}
                {toConfirm.cost_hearts ? ` e ❤️ ${toConfirm.cost_hearts}` : ''}. {firstName(d.partner?.name)} será avisado para entregar.
              </p>
            </div>
            <button
              className="btn-primary w-full"
              onClick={async () => {
                if (await app.redeemReward(toConfirm.id)) setConfirm(null);
              }}
            >
              🎁 Confirmar resgate
            </button>
          </>
        )}
      </Sheet>
      <NewRewardSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function NewRewardSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('🎁');
  const [points, setPoints] = useState(200);
  const [hearts, setHearts] = useState(0);
  const [saving, setSaving] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const ok = await app.createReward({ title, description, icon, cost_points: points, cost_hearts: hearts });
    setSaving(false);
    if (ok) {
      setTitle('');
      setDescription('');
      onClose();
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Novo prêmio">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className="label">Sugestões</span>
          <div className="flex flex-wrap gap-1.5">
            {REWARD_TEMPLATES.map((t) => (
              <button
                type="button"
                key={t.title}
                className="chip text-white/75"
                onClick={() => {
                  setTitle(t.title);
                  setIcon(t.icon);
                  setPoints(t.cost_points);
                  setHearts(t.cost_hearts);
                }}
              >
                {t.icon} {t.title}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="rtitle">
            Nome do prêmio *
          </label>
          <input id="rtitle" className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required placeholder="Ex.: Café da manhã na cama" />
        </div>
        <div>
          <label className="label" htmlFor="rdesc">
            Detalhes
          </label>
          <input id="rdesc" className="field" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="Opcional" />
        </div>
        <div>
          <span className="label">Ícone</span>
          <div className="grid grid-cols-8 gap-1">
            {ICONS.map((i) => (
              <button type="button" key={i} onClick={() => setIcon(i)} aria-pressed={icon === i} className={`rounded-lg py-1.5 text-xl ${icon === i ? 'bg-pink-500/25 ring-1 ring-pink-500' : 'bg-white/5'}`}>
                {i}
              </button>
            ))}
          </div>
        </div>
        <Stepper label="Custo em pontos" icon="🪙" value={points} onChange={setPoints} step={50} max={100000} />
        <Stepper label="Custo em corações" icon="❤️" value={hearts} onChange={setHearts} step={1} max={1000} />
        <button className="btn-primary w-full" disabled={saving}>
          Salvar prêmio
        </button>
      </form>
    </Sheet>
  );
}
