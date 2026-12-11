import { useState } from 'react';
import { Link } from 'react-router-dom';
import { InviteCard } from '../components/InviteCard';
import { Avatar, PhotoPicker, Sheet, timeAgo, XPBar } from '../components/ui';
import { ACHIEVEMENTS, CATEGORIES, CATEGORY_IDS, effectiveStatus, firstName, isActive, levelInfo, LEVELS } from '../lib/game';
import { setSoundEnabled, soundEnabled } from '../lib/sound';
import { setSystemNotifications, systemNotificationsEnabled, useApp, useData } from '../state/app';
import { useUI } from '../state/ui';

export default function ProfilePage() {
  const d = useData();
  const app = useApp();
  const ui = useUI();
  const [edit, setEdit] = useState(false);
  const [sound, setSound] = useState(soundEnabled());
  const [sysNotif, setSysNotif] = useState(systemNotificationsEnabled());
  const mine = d.missions.filter((m) => m.assigned_to === d.me.id);
  const done = mine.filter((m) => m.status === 'approved').length;
  const pending = mine.filter((m) => isActive(m)).length;
  const myAch = new Set(d.achievements.filter((a) => a.user_id === d.me.id).map((a) => a.code));
  const lvl = levelInfo(d.me.xp);

  const history = buildHistory(d);

  return (
    <div className="space-y-5">
      <section className="hud-panel hud-corner relative overflow-hidden p-5 text-center">
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-violet-600/25 to-transparent" />
        <div className="relative mx-auto w-fit">
          <Avatar name={d.me.name} url={d.me.avatar_url} size={96} />
          <div className="font-display absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-lg border border-pink-500 bg-[#0b0a12] text-sm font-bold text-pink-300">{lvl.level}</div>
        </div>
        <h1 className="font-display relative mt-3 text-2xl font-bold" data-testid="profile-name">
          {d.me.name}
        </h1>
        <p className="relative text-sm text-pink-200/80">{lvl.title}</p>
        <button className="btn-ghost relative mt-3 !py-2 text-xs" onClick={() => setEdit(true)}>
          ✏️ Editar perfil
        </button>
        <div className="mt-4 text-left">
          <XPBar xp={d.me.xp} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Mini value={d.me.xp} label="XP total" color="text-cyan-300" />
          <Mini value={done} label="Concluídas" color="text-emerald-300" />
          <Mini value={pending} label="Pendentes" color="text-amber-300" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="section-title">Níveis</h2>
        <div className="hud-panel divide-y divide-white/5">
          {LEVELS.map((l) => (
            <div key={l.level} className={`flex items-center gap-3 px-4 py-2.5 text-sm ${l.level === lvl.level ? 'bg-pink-500/10' : l.level > lvl.level ? 'opacity-45' : ''}`}>
              <span className="font-display w-6 font-bold text-pink-300">{l.level}</span>
              <span className="flex-1">{l.title}</span>
              <span className="text-xs text-white/50">{l.minXp} XP</span>
              {l.level <= lvl.level && <span>✔️</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="section-title">Conquistas</h2>
          <span className="text-xs text-white/45">
            {myAch.size}/{ACHIEVEMENTS.length}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {ACHIEVEMENTS.map((a) => {
            const got = myAch.has(a.code);
            return (
              <button
                key={a.code}
                className={`hud-panel tap flex flex-col items-center gap-1 p-2.5 text-center ${got ? 'border-amber-400/50' : 'opacity-40 grayscale'}`}
                onClick={() => (got ? void app.shareAchievement(a.code) : ui.toast(`🔒 ${a.title}: ${a.description}`, 'info'))}
                title={a.description}
                data-testid={got ? 'achievement-unlocked' : 'achievement-locked'}
              >
                <span className="text-2xl">{a.icon}</span>
                <span className="font-display text-[11px] font-semibold leading-tight">{a.title}</span>
                {got && <span className="text-[9px] uppercase tracking-wider text-amber-300">compartilhar</span>}
              </button>
            );
          })}
        </div>
      </section>

      <CoupleStats />

      <section className="space-y-3">
        <h2 className="section-title">Histórico de atividades</h2>
        {history.length === 0 ? (
          <p className="hud-panel p-4 text-center text-sm text-white/50">As atividades do casal aparecem aqui.</p>
        ) : (
          <ol className="hud-panel relative space-y-0 py-2">
            {history.slice(0, 25).map((h) => (
              <li key={h.key} className="flex gap-3 px-4 py-2 text-sm">
                <span className="w-6 text-center">{h.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-white/85">{h.text}</div>
                  <div className="text-[11px] text-white/40">{timeAgo(h.at)}</div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="section-title">Casal</h2>
        <CoupleEditor />
        {!d.partner && <InviteCard compact />}
      </section>

      <section className="space-y-3">
        <h2 className="section-title">Configurações</h2>
        <div className="hud-panel divide-y divide-white/5">
          <Toggle
            label="🔊 Sons do jogo"
            on={sound}
            onChange={(v) => {
              setSoundEnabled(v);
              setSound(v);
              if (v) ui.sfx('success');
            }}
          />
          <Toggle
            label="🔔 Notificações do sistema"
            hint={typeof Notification === 'undefined' ? 'Não suportado neste navegador' : Notification.permission === 'denied' ? 'Bloqueadas no navegador' : 'Avisos com o app aberto em segundo plano'}
            on={sysNotif}
            onChange={async (v) => {
              if (typeof Notification === 'undefined') return ui.toast('Seu navegador não suporta notificações.', 'error');
              if (v && Notification.permission !== 'granted') {
                const p = await Notification.requestPermission();
                if (p !== 'granted') return ui.toast('Permissão de notificação não concedida.', 'error');
              }
              setSystemNotifications(v);
              setSysNotif(v);
              ui.toast(v ? 'Notificações ativadas' : 'Notificações desativadas', 'success');
            }}
          />
          <Link to="/sobre" className="flex items-center justify-between px-4 py-3 text-sm">
            <span>ℹ️ Sobre o LOVE QUEST {app.mode === 'demo' && <span className="chip ml-2 text-amber-300">DEMO</span>}</span>
            <span className="text-white/40">→</span>
          </Link>
        </div>
        <button className="btn-ghost w-full" onClick={() => app.signOut()}>
          Sair da conta
        </button>
      </section>

      <EditProfileSheet open={edit} onClose={() => setEdit(false)} />
    </div>
  );
}

function Mini({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="rounded-xl bg-black/30 py-2">
      <div className={`font-display text-xl font-bold ${color}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-white/50">{label}</div>
    </div>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm">
      <span>
        {label}
        {hint && <span className="block text-[11px] text-white/40">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-pink-500 shadow-[0_0_12px_rgba(255,45,149,0.6)]' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

function EditProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const d = useData();
  const app = useApp();
  const [name, setName] = useState(d.me.name);
  const [avatar, setAvatar] = useState(d.me.avatar_url);
  return (
    <Sheet open={open} onClose={onClose} title="Editar perfil">
      <div className="space-y-4">
        <PhotoPicker value={avatar} onChange={setAvatar} label="Foto" round maxSize={320} />
        <div>
          <label className="label" htmlFor="pname">
            Nome
          </label>
          <input id="pname" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </div>
        <button
          className="btn-primary w-full"
          onClick={async () => {
            if (await app.updateProfile({ name, avatar_url: avatar })) onClose();
          }}
        >
          Salvar
        </button>
      </div>
    </Sheet>
  );
}

function CoupleEditor() {
  const d = useData();
  const app = useApp();
  const [name, setName] = useState(d.couple?.name ?? '');
  const [photo, setPhoto] = useState(d.couple?.photo_url ?? null);
  const dirty = name !== (d.couple?.name ?? '') || photo !== (d.couple?.photo_url ?? null);
  return (
    <div className="hud-panel space-y-3 p-4">
      <div className="flex items-center gap-3">
        <div className="flex -space-x-3">
          <Avatar name={d.me.name} url={d.me.avatar_url} size={40} />
          {d.partner && <Avatar name={d.partner.name} url={d.partner.avatar_url} size={40} ring="cyan" />}
        </div>
        <div className="text-sm">
          {firstName(d.me.name)} {d.partner ? `& ${firstName(d.partner.name)}` : '(aguardando parceiro)'}
          <div className="text-xs text-white/40">Código: {d.couple?.invite_code}</div>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="cname">
          Nome do casal
        </label>
        <input id="cname" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Ex.: Dupla Dinâmica" />
      </div>
      <div>
        <span className="label">Foto do casal</span>
        <PhotoPicker value={photo} onChange={setPhoto} label="Foto" maxSize={480} />
      </div>
      {photo && <img src={photo} alt="Foto do casal" className="max-h-48 w-full rounded-xl object-cover" />}
      <button className="btn-cyan w-full !py-2.5 text-xs" disabled={!dirty} onClick={() => app.updateCouple({ name: name.trim() || null, photo_url: photo })}>
        Salvar casal
      </button>
    </div>
  );
}

function CoupleStats() {
  const d = useData();
  const people = [d.me, d.partner].filter(Boolean) as NonNullable<typeof d.partner>[];
  const approved = d.missions.filter((m) => m.status === 'approved');
  const finished = d.missions.filter((m) => ['approved', 'expired'].includes(effectiveStatus(m)));
  const rate = finished.length ? Math.round((approved.length / finished.length) * 100) : 0;
  const totalPoints = d.scoreEvents.filter((e) => e.points > 0).reduce((a, e) => a + e.points, 0);
  const totalHearts = d.scoreEvents.filter((e) => e.hearts > 0).reduce((a, e) => a + e.hearts, 0);
  const byCat = CATEGORY_IDS.map((c) => ({ c, n: approved.filter((m) => m.category === c).length })).filter((x) => x.n > 0);
  const max = Math.max(1, ...byCat.map((x) => x.n));
  return (
    <section className="space-y-3">
      <h2 className="section-title">Estatísticas do casal</h2>
      <div className="grid grid-cols-2 gap-2">
        <Mini value={d.missions.length} label="Missões criadas" color="text-white" />
        <Mini value={approved.length} label="Aprovadas" color="text-emerald-300" />
        <Mini value={totalPoints} label="Pontos ganhos" color="text-amber-300" />
        <Mini value={totalHearts} label="Corações ganhos" color="text-pink-300" />
      </div>
      <div className="hud-panel space-y-3 p-4 text-sm">
        <div className="flex justify-between">
          <span className="text-white/60">Taxa de sucesso</span>
          <b className="text-emerald-300">{finished.length ? `${rate}%` : '—'}</b>
        </div>
        {people.map((p) => {
          const sent = d.missions.filter((m) => m.created_by === p.id && m.assigned_to !== p.id).length;
          const doneP = approved.filter((m) => m.assigned_to === p.id).length;
          return (
            <div key={p.id} className="flex items-center gap-3">
              <Avatar name={p.name} url={p.avatar_url} size={32} ring={p.id === d.me.id ? 'pink' : 'cyan'} />
              <div className="flex-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold">{firstName(p.name)}</span>
                  <span className="text-white/50">
                    Nv {levelInfo(p.xp).level} · {p.xp} XP
                  </span>
                </div>
                <div className="text-[11px] text-white/45">
                  {doneP} concluídas · {sent} enviadas
                </div>
              </div>
            </div>
          );
        })}
        {byCat.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="label">Missões aprovadas por categoria</div>
            {byCat.map(({ c, n }) => (
              <div key={c} className="flex items-center gap-2 text-xs">
                <span className="w-5">{CATEGORIES[c].icon}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/8">
                  <div className="h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: CATEGORIES[c].color }} />
                </div>
                <span className="w-5 text-right text-white/60">{n}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function buildHistory(d: ReturnType<typeof useData>) {
  const name = (id: string) => (id === d.me.id ? 'Você' : firstName(d.partner?.name));
  const items: { key: string; icon: string; text: string; at: string }[] = [];
  for (const m of d.missions) {
    items.push({ key: `c${m.id}`, icon: '📜', text: `${name(m.created_by)} criou "${m.title}" para ${m.assigned_to === m.created_by ? 'si' : name(m.assigned_to).replace('Você', 'você')}`, at: m.created_at });
    if (m.completed_at) items.push({ key: `d${m.id}`, icon: '✅', text: `${name(m.assigned_to)} concluiu "${m.title}"`, at: m.completed_at });
    if (m.approved_at) items.push({ key: `a${m.id}`, icon: '🏆', text: `"${m.title}" aprovada (+${m.xp} XP)`, at: m.approved_at });
  }
  for (const r of d.redemptions) {
    items.push({ key: `r${r.id}`, icon: r.icon, text: `${name(r.user_id)} resgatou "${r.title}"`, at: r.created_at });
    if (r.delivered_at) items.push({ key: `rd${r.id}`, icon: '💝', text: `"${r.title}" foi entregue`, at: r.delivered_at });
  }
  for (const a of d.achievements) {
    const def = ACHIEVEMENTS.find((x) => x.code === a.code);
    if (def) items.push({ key: `ach${a.id}`, icon: def.icon, text: `${name(a.user_id)} desbloqueou "${def.title}"`, at: a.unlocked_at });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}
