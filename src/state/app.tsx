import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { backend, GameError } from '../backend';
import { ACHIEVEMENTS, computeAchievements, effectiveStatus } from '../lib/game';
import type { AppData, AppNotification, MissionAction, NewMissionInput, NewRewardInput } from '../lib/types';
import { useUI } from './ui';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AppCtx {
  status: AuthStatus;
  data: AppData | null;
  mode: 'supabase' | 'demo';
  refresh(): Promise<void>;
  signIn(email: string, password: string): Promise<boolean>;
  signUp(name: string, email: string, password: string): Promise<boolean>;
  signOut(): Promise<void>;
  updateProfile(patch: { name?: string; avatar_url?: string | null }): Promise<boolean>;
  createCouple(): Promise<boolean>;
  joinCouple(code: string): Promise<boolean>;
  updateCouple(patch: { name?: string | null; photo_url?: string | null }): Promise<boolean>;
  createMission(input: NewMissionInput): Promise<string | null>;
  missionAction(id: string, action: MissionAction, note?: string): Promise<boolean>;
  deleteMission(id: string): Promise<boolean>;
  createReward(input: NewRewardInput): Promise<boolean>;
  deleteReward(id: string): Promise<boolean>;
  redeemReward(id: string): Promise<boolean>;
  deliverRedemption(id: string): Promise<boolean>;
  markAllRead(): Promise<void>;
  shareAchievement(code: string): Promise<void>;
}

const Ctx = createContext<AppCtx>(null!);
export const useApp = () => useContext(Ctx);
/** Atalho para telas que só existem com usuário logado. */
export const useData = () => useContext(Ctx).data!;

const SYSTEM_NOTIF_KEY = 'lq.systemNotifications';
export const systemNotificationsEnabled = () =>
  typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem(SYSTEM_NOTIF_KEY) === 'on';
export const setSystemNotifications = (on: boolean) => localStorage.setItem(SYSTEM_NOTIF_KEY, on ? 'on' : 'off');

export function AppProvider({ children }: { children: ReactNode }) {
  const ui = useUI();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [data, setData] = useState<AppData | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const busy = useRef(false);
  const attempted = useRef(new Map<string, number>());

  const refresh = useCallback(async () => {
    try {
      const uid = await backend.currentUserId();
      if (!uid) {
        setData(null);
        setStatus('signedOut');
        seen.current = null;
        return;
      }
      const d = await backend.load();
      setData(d);
      setStatus(d ? 'signedIn' : 'signedOut');
    } catch (e) {
      console.error(e);
      ui.toast(e instanceof Error ? e.message : 'Erro ao carregar dados', 'error');
      setStatus((s) => (s === 'loading' ? 'signedOut' : s));
    }
  }, [ui]);

  useEffect(() => {
    void refresh();
    return backend.onAuthChange(() => void refresh());
  }, [refresh]);

  const coupleId = data?.couple?.id ?? null;
  const signedIn = status === 'signedIn';
  useEffect(() => {
    if (!signedIn) return;
    void backend.expireMissions().catch(() => {});
    return backend.subscribe(coupleId, () => void refresh());
  }, [signedIn, coupleId, refresh]);

  // Novas notificações: som, notificação do sistema e comemoração.
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.notifications.map((n) => n.id));
    if (seen.current === null) {
      seen.current = ids;
      return;
    }
    const fresh = data.notifications.filter((n) => !seen.current!.has(n.id) && !n.read);
    seen.current = ids;
    if (!fresh.length) return;
    for (const n of fresh) onIncoming(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  function onIncoming(n: AppNotification) {
    if (n.type === 'mission_approved') {
      const m = data?.missions.find((x) => x.id === n.mission_id);
      ui.celebrate({ title: 'Missão cumprida!', subtitle: m?.title ?? n.body, rewards: m ? { xp: m.xp, points: m.points, hearts: m.hearts } : undefined, variant: 'mission' });
    } else if (n.type === 'level_up') {
      ui.celebrate({ title: n.title.replace(/^\S+\s/, ''), subtitle: n.body, variant: 'level' });
    } else {
      ui.toast(`${n.title} ${n.body}`, 'info');
    }
    if (systemNotificationsEnabled() && document.visibilityState !== 'visible') {
      try {
        new Notification(n.title, { body: n.body, icon: './icon.svg', tag: n.id });
      } catch {
        /* alguns navegadores móveis exigem service worker */
      }
    }
  }

  // Lembrete de prazo e conquistas (verificados quando os dados mudam).
  useEffect(() => {
    if (!data?.couple || busy.current) return;
    const tasks: Promise<unknown>[] = [];
    const nowMs = Date.now();
    for (const m of data.missions) {
      if (m.assigned_to !== data.me.id || !m.deadline) continue;
      const s = effectiveStatus(m, nowMs);
      if (s !== 'new' && s !== 'in_progress') continue;
      const left = new Date(m.deadline).getTime() - nowMs;
      if (left > 0 && left < 2 * 3600_000 && (attempted.current.get(`deadline:${m.id}`) ?? 0) < 3 && !data.notifications.some((n) => n.type === 'mission_deadline' && n.mission_id === m.id)) {
        attempted.current.set(`deadline:${m.id}`, (attempted.current.get(`deadline:${m.id}`) ?? 0) + 1);
        const mins = Math.max(1, Math.round(left / 60000));
        tasks.push(backend.notify(data.me.id, 'mission_deadline', '⏰ MISSÃO PERTO DO PRAZO!', `"${m.title}" termina em ${mins >= 60 ? `${Math.round(mins / 60)}h` : `${mins} min`}. ❤️ Seu parceiro está esperando essa missão!`, m.id));
      }
    }
    const heartsEarned = data.scoreEvents.filter((e) => e.user_id === data.me.id && e.hearts > 0).reduce((a, e) => a + e.hearts, 0);
    const myRedemptions = data.redemptions.filter((r) => r.user_id === data.me.id).length;
    const have = new Set(data.achievements.filter((a) => a.user_id === data.me.id).map((a) => a.code));
    const unlocked = computeAchievements(data.me.id, data.me, data.missions, myRedemptions, heartsEarned).filter((c) => !have.has(c) && (attempted.current.get(`ach:${data.me.id}:${c}`) ?? 0) < 3);
    for (const code of unlocked) {
      const def = ACHIEVEMENTS.find((a) => a.code === code)!;
      attempted.current.set(`ach:${data.me.id}:${code}`, (attempted.current.get(`ach:${data.me.id}:${code}`) ?? 0) + 1);
      // a notificação só é enviada na primeira tentativa
      tasks.push(backend.unlockAchievement(code));
      if (attempted.current.get(`ach:${data.me.id}:${code}`) === 1) tasks.push(backend.notify(data.me.id, 'achievement', '🏅 CONQUISTA DESBLOQUEADA!', `${def.icon} ${def.title} — ${def.description}`));
    }
    if (!tasks.length) return;
    busy.current = true;
    Promise.allSettled(tasks).finally(() => {
      busy.current = false;
      void refresh();
    });
  }, [data, refresh]);

  // Verifica prazos periodicamente mesmo sem mudanças.
  useEffect(() => {
    if (!signedIn) return;
    const t = setInterval(() => void refresh(), 60_000);
    return () => clearInterval(t);
  }, [signedIn, refresh]);

  async function run<T>(fn: () => Promise<T>, success?: string): Promise<{ ok: boolean; value?: T }> {
    try {
      const value = await fn();
      if (success) ui.toast(success, 'success');
      await refresh();
      return { ok: true, value };
    } catch (e) {
      ui.toast(e instanceof GameError || e instanceof Error ? e.message : 'Algo deu errado.', 'error');
      await refresh();
      return { ok: false };
    }
  }

  const ctx: AppCtx = {
    status,
    data,
    mode: backend.mode,
    refresh,
    signIn: async (email, password) => (await run(() => backend.signIn(email, password))).ok,
    async signUp(name, email, password) {
      const r = await run(() => backend.signUp(name, email, password));
      if (r.ok && r.value?.needsConfirmation) ui.toast('Conta criada! Confirme seu e-mail para entrar.', 'success');
      return r.ok;
    },
    signOut: async () => {
      await backend.signOut();
      await refresh();
    },
    updateProfile: async (p) => (await run(() => backend.updateProfile(p), 'Perfil atualizado')).ok,
    createCouple: async () => (await run(() => backend.createCouple(), 'Casal criado! Agora convide seu parceiro.')).ok,
    joinCouple: async (code) => (await run(() => backend.joinCouple(code), '💑 Vocês estão conectados!')).ok,
    updateCouple: async (p) => (await run(() => backend.updateCouple(p), 'Casal atualizado')).ok,
    createMission: async (input) => {
      const r = await run(() => backend.createMission(input));
      if (r.ok) ui.celebrate({ title: 'Missão enviada!', subtitle: input.title, variant: 'mission' });
      return r.ok ? (r.value as string) : null;
    },
    missionAction: async (id, action, note) => {
      const msg = { start: 'Missão iniciada. Boa sorte! 🚀', complete: 'Missão concluída! Aguardando aprovação ✅', approve: undefined, reject: 'Missão devolvida para ajustes' }[action];
      const r = await run(() => backend.missionAction(id, action, note), msg);
      if (r.ok && action === 'approve') ui.celebrate({ title: 'Missão aprovada!', subtitle: 'A recompensa foi entregue ao seu parceiro.', variant: 'mission' });
      return r.ok;
    },
    deleteMission: async (id) => (await run(() => backend.deleteMission(id), 'Missão cancelada')).ok,
    createReward: async (i) => (await run(() => backend.createReward(i), 'Prêmio cadastrado 🎁')).ok,
    deleteReward: async (id) => (await run(() => backend.deleteReward(id), 'Prêmio removido')).ok,
    redeemReward: async (id) => {
      const reward = data?.rewards.find((r) => r.id === id);
      const r = await run(() => backend.redeemReward(id));
      if (r.ok) ui.celebrate({ title: 'Prêmio resgatado!', subtitle: reward ? `${reward.icon} ${reward.title}` : undefined, variant: 'reward' });
      return r.ok;
    },
    deliverRedemption: async (id) => (await run(() => backend.deliverRedemption(id), 'Prêmio marcado como entregue 💝')).ok,
    markAllRead: async () => {
      const ids = data?.notifications.filter((n) => !n.read).map((n) => n.id) ?? [];
      if (ids.length) await run(() => backend.markNotificationsRead(ids));
    },
    shareAchievement: async (code) => {
      const def = ACHIEVEMENTS.find((a) => a.code === code);
      if (!def || !data) return;
      const text = `${def.icon} ${data.me.name} desbloqueou "${def.title}" no LOVE QUEST!`;
      if (data.partner) {
        await run(() => backend.notify(data.partner!.id, 'achievement', '🏅 CONQUISTA COMPARTILHADA!', text), 'Conquista compartilhada com seu parceiro');
      }
      if (navigator.share) {
        try {
          await navigator.share({ title: 'LOVE QUEST', text });
        } catch {
          /* cancelado */
        }
      } else if (!data.partner) {
        await navigator.clipboard?.writeText(text);
        ui.toast('Texto copiado!', 'success');
      }
    },
  };

  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}
