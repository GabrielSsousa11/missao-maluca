import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppData, Profile } from '../lib/types';
import { GameError, type Backend } from './types';

function check<T>(res: { data: T; error: { message: string } | null } | { data: unknown; error: { message: string } }): T {
  if (res.error) throw new GameError(translate(res.error.message));
  return res.data as T;
}

function translate(msg: string) {
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/User already registered/i.test(msg)) return 'Este e-mail já está cadastrado.';
  if (/Email not confirmed/i.test(msg)) return 'Confirme seu e-mail antes de entrar (veja sua caixa de entrada).';
  if (/Password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.';
  return msg;
}

export function createSupabaseBackend(url: string, key: string): Backend {
  const sb: SupabaseClient = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });

  async function uid() {
    const { data } = await sb.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async function rpc(fn: string, args?: Record<string, unknown>) {
    return check(await sb.rpc(fn, args));
  }

  return {
    mode: 'supabase',
    currentUserId: uid,
    async signUp(name, email, password) {
      const res = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { name: name.trim() }, emailRedirectTo: window.location.origin + window.location.pathname },
      });
      check(res);
      return { needsConfirmation: !res.data.session };
    },
    async signIn(email, password) {
      check(await sb.auth.signInWithPassword({ email: email.trim(), password }));
    },
    async signOut() {
      await sb.auth.signOut();
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') cb();
      });
      return () => data.subscription.unsubscribe();
    },
    subscribe(coupleId, cb) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const fire = () => {
        clearTimeout(timer);
        timer = setTimeout(cb, 250);
      };
      const ch = sb.channel(`couple-${coupleId ?? 'none'}-${Math.random().toString(36).slice(2)}`);
      const tables = ['missions', 'rewards', 'redemptions', 'achievements', 'notifications', 'score_events'];
      if (coupleId) {
        for (const t of tables) ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `couple_id=eq.${coupleId}` }, fire);
        ch.on('postgres_changes', { event: '*', schema: 'public', table: 'couples', filter: `id=eq.${coupleId}` }, fire);
      }
      ch.on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, fire);
      ch.subscribe();
      const onFocus = () => document.visibilityState === 'visible' && fire();
      document.addEventListener('visibilitychange', onFocus);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', onFocus);
        void sb.removeChannel(ch);
      };
    },
    async load() {
      const id = await uid();
      if (!id) return null;
      const me = check(await sb.from('profiles').select('*').eq('id', id).maybeSingle()) as Profile | null;
      if (!me) return null;
      if (!me.couple_id) {
        return { me, partner: null, couple: null, missions: [], rewards: [], redemptions: [], scoreEvents: [], achievements: [], notifications: [] };
      }
      const cid = me.couple_id;
      const [partner, couple, missions, rewards, redemptions, scoreEvents, achievements, notifications] = await Promise.all([
        sb.from('profiles').select('*').eq('couple_id', cid).neq('id', id).maybeSingle(),
        sb.from('couples').select('*').eq('id', cid).single(),
        sb.from('missions').select('*').eq('couple_id', cid).order('created_at', { ascending: false }),
        sb.from('rewards').select('*').eq('couple_id', cid).order('cost_points'),
        sb.from('redemptions').select('*').eq('couple_id', cid).order('created_at', { ascending: false }),
        sb.from('score_events').select('*').eq('couple_id', cid).order('created_at', { ascending: false }).limit(200),
        sb.from('achievements').select('*').eq('couple_id', cid),
        sb.from('notifications').select('*').eq('user_id', id).order('created_at', { ascending: false }).limit(100),
      ]);
      return {
        me,
        partner: check(partner),
        couple: check(couple),
        missions: check(missions),
        rewards: check(rewards),
        redemptions: check(redemptions),
        scoreEvents: check(scoreEvents),
        achievements: check(achievements),
        notifications: check(notifications),
      } as AppData;
    },
    async updateProfile(patch) {
      const id = await uid();
      check(await sb.from('profiles').update(patch).eq('id', id!));
    },
    async createCouple() {
      await rpc('create_couple');
    },
    async joinCouple(code) {
      await rpc('join_couple', { p_code: code });
    },
    async updateCouple(patch) {
      const id = await uid();
      const me = check(await sb.from('profiles').select('couple_id').eq('id', id!).single()) as { couple_id: string };
      check(await sb.from('couples').update(patch).eq('id', me.couple_id));
    },
    async createMission(i) {
      return (await rpc('create_mission', {
        p_title: i.title,
        p_description: i.description,
        p_category: i.category,
        p_assigned_to: i.assigned_to,
        p_location_name: i.location_name,
        p_lat: i.lat,
        p_lng: i.lng,
        p_deadline: i.deadline,
        p_difficulty: i.difficulty,
        p_points: i.points,
        p_hearts: i.hearts,
        p_photo_url: i.photo_url,
      })) as string;
    },
    async missionAction(id, action, note) {
      await rpc('mission_action', { p_id: id, p_action: action, p_note: note ?? null });
    },
    async deleteMission(id) {
      await rpc('delete_mission', { p_id: id });
    },
    async expireMissions() {
      await rpc('expire_missions');
    },
    async createReward(input) {
      const id = await uid();
      const me = check(await sb.from('profiles').select('couple_id').eq('id', id!).single()) as { couple_id: string };
      check(await sb.from('rewards').insert({ ...input, couple_id: me.couple_id, created_by: id }));
    },
    async deleteReward(id) {
      check(await sb.from('rewards').delete().eq('id', id));
    },
    async redeemReward(id) {
      await rpc('redeem_reward', { p_reward: id });
    },
    async deliverRedemption(id) {
      await rpc('deliver_redemption', { p_id: id });
    },
    async markNotificationsRead(ids) {
      if (ids.length) check(await sb.from('notifications').update({ read: true }).in('id', ids));
    },
    async notify(userId, type, title, body, missionId = null) {
      const id = await uid();
      const me = check(await sb.from('profiles').select('couple_id').eq('id', id!).single()) as { couple_id: string };
      check(await sb.from('notifications').insert({ couple_id: me.couple_id, user_id: userId, type, title, body, mission_id: missionId }));
    },
    async unlockAchievement(code) {
      const id = await uid();
      const me = check(await sb.from('profiles').select('couple_id').eq('id', id!).single()) as { couple_id: string };
      const res = await sb.from('achievements').insert({ couple_id: me.couple_id, user_id: id, code });
      if (res.error && !/duplicate/i.test(res.error.message)) throw new GameError(res.error.message);
    },
  };
}
