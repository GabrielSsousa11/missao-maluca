import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { fileToDataUrl } from '../lib/image';
import { levelInfo } from '../lib/game';
import { useUI } from '../state/ui';

export function Avatar({ name, url, size = 48, ring = 'pink' }: { name?: string | null; url?: string | null; size?: number; ring?: 'pink' | 'cyan' | 'none' }) {
  const initials = (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
  const ringCls = ring === 'pink' ? 'ring-pink-500/80 shadow-[0_0_16px_rgba(255,45,149,0.45)]' : ring === 'cyan' ? 'ring-cyan-400/80 shadow-[0_0_16px_rgba(34,211,238,0.45)]' : 'ring-transparent';
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full ring-2 ${ringCls} bg-gradient-to-br from-violet-700 to-pink-600`} style={{ width: size, height: size }}>
      {url ? (
        <img src={url} alt={name ?? 'avatar'} className="h-full w-full object-cover" />
      ) : (
        <div className="font-display grid h-full w-full place-items-center font-bold text-white" style={{ fontSize: size * 0.38 }}>
          {initials || '?'}
        </div>
      )}
    </div>
  );
}

export function XPBar({ xp, compact = false }: { xp: number; compact?: boolean }) {
  const lvl = levelInfo(xp);
  return (
    <div>
      {!compact && (
        <div className="mb-1.5 flex items-end justify-between text-xs">
          <span className="font-display tracking-wider text-white/70">{xp} XP</span>
          <span className="text-white/50">{lvl.next ? `faltam ${lvl.toNext} XP para o nível ${lvl.next.level}` : 'nível máximo!'}</span>
        </div>
      )}
      <div className="h-2.5 overflow-hidden rounded-full bg-white/8 ring-1 ring-white/10" role="progressbar" aria-valuenow={Math.round(lvl.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso de XP">
        <div className="xp-fill h-full rounded-full" style={{ width: `${Math.max(4, lvl.progress * 100)}%` }} />
      </div>
    </div>
  );
}

export function LevelBadge({ xp }: { xp: number }) {
  const lvl = levelInfo(xp);
  return (
    <div className="flex items-center gap-2">
      <div className="font-display grid h-10 w-10 place-items-center rounded-lg border border-pink-500/60 bg-pink-500/10 text-lg font-bold text-pink-300 shadow-[0_0_14px_rgba(255,45,149,0.35)]">{lvl.level}</div>
      <div className="leading-tight">
        <div className="font-display text-[10px] tracking-[0.25em] text-white/50">NÍVEL {lvl.level}</div>
        <div className="font-display text-sm font-semibold">{lvl.title}</div>
      </div>
    </div>
  );
}

export function StatTile({ icon, value, label, color = 'text-white', to }: { icon: string; value: number | string; label: string; color?: string; to?: string }) {
  const inner = (
    <>
      <div className="text-lg">{icon}</div>
      <div className={`font-display text-xl font-bold ${color}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-widest text-white/50">{label}</div>
    </>
  );
  const cls = 'hud-panel tap flex flex-col items-center gap-0.5 px-2 py-3 text-center';
  return to ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function PageHeader({ title, subtitle, back, right }: { title: string; subtitle?: string; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="mb-4 flex items-center gap-3">
      {back && (
        <button onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))} className="btn-ghost h-10 w-10 !p-0" aria-label="Voltar">
          ←
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="font-display truncate text-2xl font-bold uppercase tracking-wide">{title}</h1>
        {subtitle && <p className="text-sm text-white/55">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="hud-panel flex flex-col items-center gap-2 px-6 py-8 text-center">
      <div className="text-4xl">{icon}</div>
      <div className="font-display font-semibold uppercase tracking-wider">{title}</div>
      {text && <p className="text-sm text-white/55">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  // portal: evita que animações da página (stacking context) prendam o modal atrás da barra inferior
  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="page-in hud-panel hud-corner safe-bottom max-h-[88vh] w-full max-w-md overflow-y-auto rounded-b-none p-5 sm:rounded-b-[14px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider">{title}</h2>
          <button className="btn-ghost h-9 w-9 !p-0" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function PhotoPicker({ value, onChange, label = 'Foto', round = false, maxSize = 640 }: { value: string | null; onChange: (v: string | null) => void; label?: string; round?: boolean; maxSize?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const ui = useUI();
  const [loading, setLoading] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => ref.current?.click()} className={`tap grid h-20 w-20 shrink-0 place-items-center overflow-hidden border border-dashed border-white/25 bg-white/5 ${round ? 'rounded-full' : 'rounded-xl'}`} aria-label={`Escolher ${label.toLowerCase()}`}>
        {value ? <img src={value} alt={label} className="h-full w-full object-cover" /> : <span className="text-2xl">{loading ? '⏳' : '📷'}</span>}
      </button>
      <div className="flex flex-col gap-1.5">
        <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => ref.current?.click()}>
          {value ? 'Trocar' : 'Escolher'} {label.toLowerCase()}
        </button>
        {value && (
          <button type="button" className="text-left text-xs text-white/50 underline" onClick={() => onChange(null)}>
            Remover
          </button>
        )}
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setLoading(true);
          try {
            onChange(await fileToDataUrl(f, maxSize));
          } catch (err) {
            ui.toast((err as Error).message, 'error');
          } finally {
            setLoading(false);
          }
        }}
      />
    </div>
  );
}

export function Stepper({ value, onChange, step = 10, min = 0, max = 10000, label, icon }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; label: string; icon: string }) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v || 0)));
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" className="btn-ghost h-11 w-11 !p-0 text-lg" onClick={() => onChange(clamp(value - step))} aria-label={`Diminuir ${label}`}>
          −
        </button>
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">{icon}</span>
          <input className="field font-display !pl-9 text-center font-bold" inputMode="numeric" value={value} onChange={(e) => onChange(clamp(Number(e.target.value.replace(/\D/g, ''))))} aria-label={label} />
        </div>
        <button type="button" className="btn-ghost h-11 w-11 !p-0 text-lg" onClick={() => onChange(clamp(value + step))} aria-label={`Aumentar ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

export function timeLeft(deadline: string | null, now = Date.now()) {
  if (!deadline) return null;
  const ms = new Date(deadline).getTime() - now;
  if (ms <= 0) return 'prazo encerrado';
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min restantes`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h restantes`;
  return `${Math.round(h / 24)} dias restantes`;
}

export function formatDateTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return `há ${Math.floor(s / 86400)} d`;
}
