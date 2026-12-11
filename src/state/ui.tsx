import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { play, type Sfx } from '../lib/sound';

type ToastKind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}
export interface Celebration {
  title: string;
  subtitle?: string;
  rewards?: { xp?: number; points?: number; hearts?: number };
  variant?: 'mission' | 'level' | 'reward' | 'achievement';
}

interface UICtx {
  toast(text: string, kind?: ToastKind): void;
  celebrate(c: Celebration): void;
  sfx(s: Sfx): void;
}

const Ctx = createContext<UICtx>(null!);
export const useUI = () => useContext(Ctx);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [queue, setQueue] = useState<Celebration[]>([]);
  const seq = useRef(0);

  const toast = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, kind, text }]);
    play(kind === 'error' ? 'error' : kind === 'success' ? 'tap' : 'notify');
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const celebrate = useCallback((c: Celebration) => {
    setQueue((q) => [...q, c]);
    play(c.variant === 'level' ? 'levelup' : 'success');
  }, []);

  const current = queue[0];
  const value = useMemo(() => ({ toast, celebrate, sfx: play }), [toast, celebrate]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[1200] mx-auto flex max-w-md flex-col gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`toast-in hud-panel pointer-events-auto flex items-center gap-2 px-4 py-3 text-sm font-semibold ${
              t.kind === 'error' ? 'border-red-500/60 text-red-200' : t.kind === 'success' ? 'border-emerald-400/50 text-emerald-100' : 'text-white'
            }`}
          >
            <span>{t.kind === 'error' ? '⚠️' : t.kind === 'success' ? '✔️' : '💬'}</span>
            <span>{t.text}</span>
          </div>
        ))}
      </div>
      {current && <CelebrationOverlay c={current} onClose={() => setQueue((q) => q.slice(1))} />}
    </Ctx.Provider>
  );
}

function CelebrationOverlay({ c, onClose }: { c: Celebration; onClose: () => void }) {
  const accent = c.variant === 'level' ? 'from-cyan-300 via-violet-400 to-pink-400' : c.variant === 'reward' ? 'from-amber-200 via-pink-400 to-violet-400' : 'from-pink-400 via-fuchsia-300 to-cyan-300';
  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="celebrate-burst pointer-events-none absolute inset-0" />
      {Array.from({ length: 18 }).map((_, i) => (
        <span key={i} className="confetti" style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 6) * 0.12}s`, background: ['#ff2d95', '#9b5cff', '#22d3ee', '#fbbf24'][i % 4] }} />
      ))}
      <div className="celebrate-pop relative w-full px-6 text-center">
        <div className="celebrate-band py-6">
          <p className="font-display text-xs tracking-[0.5em] text-white/70">LOVE QUEST</p>
          <h2 className={`font-display bg-gradient-to-r ${accent} bg-clip-text text-4xl font-bold uppercase leading-tight text-transparent drop-shadow-[0_0_18px_rgba(255,45,149,0.5)]`}>{c.title}</h2>
          {c.subtitle && <p className="mt-2 text-base text-white/80">{c.subtitle}</p>}
        </div>
        {c.rewards && (
          <div className="mt-5 flex justify-center gap-3">
            {c.rewards.xp ? <RewardChip label="XP" value={c.rewards.xp} color="text-cyan-300" delay={0.3} /> : null}
            {c.rewards.points ? <RewardChip label="PONTOS" value={c.rewards.points} color="text-amber-300" delay={0.45} /> : null}
            {c.rewards.hearts ? <RewardChip label="❤️" value={c.rewards.hearts} color="text-pink-300" delay={0.6} /> : null}
          </div>
        )}
        <button className="btn-primary mt-8" onClick={onClose} autoFocus>
          CONTINUAR
        </button>
      </div>
    </div>
  );
}

function RewardChip({ label, value, color, delay }: { label: string; value: number; color: string; delay: number }) {
  return (
    <div className="float-up hud-panel px-4 py-2" style={{ animationDelay: `${delay}s` }}>
      <div className={`font-display text-2xl font-bold ${color}`}>+{value}</div>
      <div className="text-[10px] tracking-widest text-white/60">{label}</div>
    </div>
  );
}
