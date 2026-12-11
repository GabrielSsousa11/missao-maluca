import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LocationPicker, type PickedLocation } from '../components/maps';
import { Empty, PageHeader, PhotoPicker, Stepper } from '../components/ui';
import { CATEGORIES, CATEGORY_IDS, DIFFICULTIES, firstName, MISSION_TEMPLATES } from '../lib/game';
import type { CategoryId, Difficulty } from '../lib/types';
import { useApp, useData } from '../state/app';
import { useUI } from '../state/ui';

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function NewMission() {
  const d = useData();
  const app = useApp();
  const ui = useUI();
  const nav = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignee, setAssignee] = useState(d.partner?.id ?? d.me.id);
  const [category, setCategory] = useState<CategoryId>('romance');
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [deadline, setDeadline] = useState(() => toLocalInput(new Date(Date.now() + 4 * 3600_000)));
  const [hasDeadline, setHasDeadline] = useState(true);
  const [difficulty, setDifficulty] = useState<Difficulty>(2);
  const [points, setPoints] = useState(50);
  const [hearts, setHearts] = useState(2);
  const [photo, setPhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!d.partner) {
    return (
      <div>
        <PageHeader title="Nova missão" back />
        <Empty icon="💌" title="Convide seu parceiro primeiro" text="Missões são criadas para o outro membro do casal." action={<Link to="/" className="btn-primary text-xs">Ver convite</Link>} />
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) return ui.toast('Dê um nome à missão (mínimo 3 letras).', 'error');
    let dl: string | null = null;
    if (hasDeadline) {
      const t = new Date(deadline);
      if (isNaN(t.getTime())) return ui.toast('Data limite inválida.', 'error');
      if (t.getTime() < Date.now()) return ui.toast('O prazo precisa estar no futuro.', 'error');
      dl = t.toISOString();
    }
    setSaving(true);
    const id = await app.createMission({
      title: title.trim().toUpperCase(),
      description,
      category,
      assigned_to: assignee,
      location_name: location?.name ?? null,
      lat: location?.lat ?? null,
      lng: location?.lng ?? null,
      deadline: dl,
      difficulty,
      points,
      hearts,
      photo_url: photo,
    });
    setSaving(false);
    if (id) nav(`/missoes/${id}`, { replace: true });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <PageHeader title="Nova missão" subtitle={`Desafie ${firstName(d.partner.name)} 😈`} back />

      <section>
        <span className="label">Modelos rápidos</span>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {MISSION_TEMPLATES.map((t) => (
            <button
              type="button"
              key={t.title}
              className="hud-panel tap w-44 shrink-0 p-3 text-left"
              onClick={() => {
                setTitle(t.title);
                setDescription(t.description);
                setCategory(t.category);
                setDifficulty(t.difficulty);
                setPoints(t.points);
                setHearts(t.hearts);
                ui.sfx('tap');
              }}
            >
              <div className="text-xl">{CATEGORIES[t.category].icon}</div>
              <div className="font-display mt-1 line-clamp-2 text-xs font-bold uppercase leading-tight">{t.title}</div>
            </button>
          ))}
        </div>
      </section>

      <div>
        <label className="label" htmlFor="title">
          Nome da missão *
        </label>
        <input id="title" className="field font-display font-bold uppercase tracking-wide" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="EX.: OPERAÇÃO JANTAR" required />
      </div>
      <div>
        <label className="label" htmlFor="desc">
          Descrição / instruções
        </label>
        <textarea id="desc" className="field min-h-24" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Explique o que precisa ser feito…" />
      </div>

      <div>
        <span className="label">Responsável</span>
        <div className="grid grid-cols-2 gap-2">
          {[d.partner, d.me].map((p) => (
            <button type="button" key={p.id} onClick={() => setAssignee(p.id)} aria-pressed={assignee === p.id} className={`hud-panel tap px-3 py-3 text-sm font-semibold ${assignee === p.id ? '!border-pink-500 bg-pink-500/10 text-white' : 'text-white/60'}`}>
              {p.id === d.me.id ? '🙋 Eu mesmo' : `💘 ${firstName(p.name)}`}
            </button>
          ))}
        </div>
        {assignee === d.me.id && <p className="mt-1.5 text-xs text-white/45">{firstName(d.partner.name)} vai confirmar quando você concluir.</p>}
      </div>

      <div>
        <span className="label">Categoria</span>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORY_IDS.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className="hud-panel tap flex items-center gap-2 px-3 py-2.5 text-left text-sm"
              style={category === c ? { borderColor: CATEGORIES[c].color, background: `${CATEGORIES[c].color}1a`, boxShadow: `0 0 14px ${CATEGORIES[c].color}40` } : undefined}
            >
              <span className="text-lg">{CATEGORIES[c].icon}</span>
              <span className={category === c ? 'text-white' : 'text-white/60'}>{CATEGORIES[c].label}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Local (opcional)</span>
        <LocationPicker value={location} onChange={setLocation} category={category} />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="label !mb-0" htmlFor="deadline">
            Data e horário limite
          </label>
          <label className="flex items-center gap-2 text-xs text-white/60">
            <input type="checkbox" checked={hasDeadline} onChange={(e) => setHasDeadline(e.target.checked)} className="accent-pink-500" /> com prazo
          </label>
        </div>
        {hasDeadline && <input id="deadline" type="datetime-local" className="field [color-scheme:dark]" value={deadline} min={toLocalInput(new Date())} onChange={(e) => setDeadline(e.target.value)} />}
      </div>

      <div>
        <span className="label">Dificuldade</span>
        <div className="grid grid-cols-4 gap-2">
          {([1, 2, 3, 4] as Difficulty[]).map((lv) => (
            <button type="button" key={lv} onClick={() => setDifficulty(lv)} aria-pressed={difficulty === lv} className={`hud-panel tap px-1 py-2.5 text-center ${difficulty === lv ? '!border-amber-400 bg-amber-400/10' : ''}`}>
              <div className="text-xs text-amber-300">{'★'.repeat(lv)}</div>
              <div className={`font-display text-[11px] font-semibold uppercase ${difficulty === lv ? 'text-white' : 'text-white/55'}`}>{DIFFICULTIES[lv].label}</div>
              <div className="text-[10px] text-cyan-300">{DIFFICULTIES[lv].xp} XP</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <Stepper label="Pontos de recompensa" icon="🪙" value={points} onChange={setPoints} step={10} max={10000} />
        <Stepper label="Corações de recompensa" icon="❤️" value={hearts} onChange={setHearts} step={1} max={100} />
      </div>

      <div>
        <span className="label">Foto de referência (opcional)</span>
        <PhotoPicker value={photo} onChange={setPhoto} label="Foto" />
      </div>

      <div className="hud-panel flex items-center justify-between p-3 text-sm">
        <span className="text-white/60">Recompensa total</span>
        <span className="font-display font-bold">
          <span className="text-cyan-300">{DIFFICULTIES[difficulty].xp} XP</span> · <span className="text-amber-300">{points} pts</span> · <span className="text-pink-300">{hearts} ❤️</span>
        </span>
      </div>

      <button className="btn-primary w-full !py-4 text-base" disabled={saving}>
        {saving ? 'Enviando…' : '🚀 Enviar missão'}
      </button>
    </form>
  );
}
