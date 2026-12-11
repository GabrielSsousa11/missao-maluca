import { Link, useSearchParams } from 'react-router-dom';
import { MissionCard } from '../components/MissionCard';
import { Empty, PageHeader } from '../components/ui';
import { CATEGORIES, CATEGORY_IDS, effectiveStatus } from '../lib/game';
import type { CategoryId, Mission } from '../lib/types';
import { useData } from '../state/app';

const FILTERS = [
  { id: 'todo', label: 'Para mim' },
  { id: 'review', label: 'Aprovar' },
  { id: 'sent', label: 'Enviadas' },
  { id: 'done', label: 'Concluídas' },
  { id: 'all', label: 'Todas' },
] as const;
type FilterId = (typeof FILTERS)[number]['id'];

export default function MissionsPage() {
  const d = useData();
  const [params, setParams] = useSearchParams();
  const f = (params.get('f') as FilterId) || 'todo';
  const cat = params.get('c') as CategoryId | null;
  const now = Date.now();

  const match = (m: Mission) => matchFor(f, m);
  function matchFor(id: FilterId, m: Mission) {
    const s = effectiveStatus(m, now);
    switch (id) {
      case 'todo':
        return m.assigned_to === d.me.id && (s === 'new' || s === 'in_progress' || s === 'completed');
      case 'review':
        return m.assigned_to !== d.me.id && s === 'completed';
      case 'sent':
        return m.created_by === d.me.id && m.assigned_to !== d.me.id && s !== 'approved' && s !== 'expired';
      case 'done':
        return s === 'approved' || s === 'expired';
      default:
        return true;
    }
  }
  const list = d.missions
    .filter(match)
    .filter((m) => !cat || m.category === cat)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  // contador (badge) apenas nas abas que pedem ação
  const count = (id: FilterId) =>
    id === 'review' ? d.missions.filter((m) => matchFor(id, m)).length : id === 'todo' ? d.missions.filter((m) => matchFor(id, m) && m.status !== 'completed').length : 0;
  const set = (k: string, v: string | null) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  return (
    <div>
      <PageHeader
        title="Missões"
        subtitle={`${d.missions.length} no total`}
        right={
          d.partner ? (
            <Link to="/missoes/nova" className="btn-primary !px-3 !py-2 text-xs">
              ＋ Nova
            </Link>
          ) : undefined
        }
      />
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
        {FILTERS.map((x) => {
          const n = count(x.id);
          return (
            <button key={x.id} role="tab" aria-selected={f === x.id} onClick={() => set('f', x.id)} className={`chip !px-3 !py-1.5 !text-xs transition ${f === x.id ? '!border-pink-500 !bg-pink-500/20 text-white' : 'text-white/60'}`}>
              {x.label}
              {n > 0 && <span className="rounded-full bg-pink-500 px-1.5 text-[10px] text-white">{n}</span>}
            </button>
          );
        })}
      </div>
      <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        <button onClick={() => set('c', null)} className={`chip ${!cat ? '!border-cyan-400 text-cyan-200' : 'text-white/50'}`}>
          Todas categorias
        </button>
        {CATEGORY_IDS.map((c) => (
          <button key={c} onClick={() => set('c', cat === c ? null : c)} className={`chip ${cat === c ? 'text-white' : 'text-white/50'}`} style={cat === c ? { borderColor: CATEGORIES[c].color, background: `${CATEGORIES[c].color}22` } : undefined}>
            {CATEGORIES[c].icon} {CATEGORIES[c].label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty
          icon={f === 'review' ? '✅' : f === 'done' ? '🏆' : '🎯'}
          title={f === 'review' ? 'Nada para aprovar' : f === 'done' ? 'Nenhuma missão finalizada ainda' : 'Nenhuma missão aqui'}
          text={f === 'todo' ? 'Quando seu parceiro te enviar uma missão, ela aparece aqui.' : undefined}
        />
      ) : (
        <div className="stagger space-y-3">
          {list.map((m) => (
            <MissionCard key={m.id} m={m} />
          ))}
        </div>
      )}
    </div>
  );
}
