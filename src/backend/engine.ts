/**
 * Regras do jogo para o MODO DEMONSTRAÇÃO.
 * Espelha as funções SQL de supabase/migrations (create_mission, mission_action, ...),
 * para que o comportamento seja o mesmo com ou sem Supabase.
 */
import { DIFFICULTIES, levelInfo } from '../lib/game';
import type {
  Achievement,
  AppData,
  AppNotification,
  Couple,
  Mission,
  MissionAction,
  NewMissionInput,
  NewRewardInput,
  NotificationType,
  Profile,
  Redemption,
  Reward,
  ScoreEvent,
} from '../lib/types';
import { GameError } from './types';

export interface DemoUser {
  id: string;
  email: string;
  passHash: string;
}

export interface DB {
  users: DemoUser[];
  profiles: Profile[];
  couples: Couple[];
  missions: Mission[];
  rewards: Reward[];
  redemptions: Redemption[];
  scoreEvents: ScoreEvent[];
  achievements: Achievement[];
  notifications: AppNotification[];
}

export const emptyDB = (): DB => ({
  users: [],
  profiles: [],
  couples: [],
  missions: [],
  rewards: [],
  redemptions: [],
  scoreEvents: [],
  achievements: [],
  notifications: [],
});

export const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

const now = () => new Date().toISOString();
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function profileOf(db: DB, uid: string) {
  const p = db.profiles.find((x) => x.id === uid);
  if (!p) throw new GameError('Perfil não encontrado.');
  return p;
}

function coupleMembers(db: DB, coupleId: string) {
  return db.profiles.filter((p) => p.couple_id === coupleId);
}

function requireCouple(db: DB, uid: string) {
  const me = profileOf(db, uid);
  if (!me.couple_id) throw new GameError('Você ainda não está vinculado a um casal.');
  return { me, coupleId: me.couple_id };
}

function partnerOf(db: DB, uid: string) {
  const { coupleId } = requireCouple(db, uid);
  return coupleMembers(db, coupleId).find((p) => p.id !== uid) ?? null;
}

export function pushNotification(db: DB, coupleId: string, userId: string, type: NotificationType | string, title: string, body: string, missionId: string | null = null) {
  db.notifications.push({
    id: uuid(),
    couple_id: coupleId,
    user_id: userId,
    type: type as NotificationType,
    title,
    body,
    mission_id: missionId,
    read: false,
    created_at: now(),
  });
}

export function createProfile(db: DB, id: string, name: string) {
  db.profiles.push({ id, name: name.trim() || 'Jogador', avatar_url: null, couple_id: null, xp: 0, points: 0, hearts: 0, created_at: now() });
}

export function createCouple(db: DB, uid: string) {
  const me = profileOf(db, uid);
  if (me.couple_id) throw new GameError('Você já faz parte de um casal.');
  let code = '';
  do {
    code = Array.from({ length: 6 }, () => INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)]).join('');
  } while (db.couples.some((c) => c.invite_code === code));
  const couple: Couple = { id: uuid(), invite_code: code, name: null, photo_url: null, created_by: uid, created_at: now() };
  db.couples.push(couple);
  me.couple_id = couple.id;
  return couple;
}

export function joinCouple(db: DB, uid: string, rawCode: string) {
  const me = profileOf(db, uid);
  if (me.couple_id) throw new GameError('Você já faz parte de um casal.');
  const code = rawCode.trim().toUpperCase();
  const couple = db.couples.find((c) => c.invite_code === code);
  if (!couple) throw new GameError('Código de convite inválido.');
  const members = coupleMembers(db, couple.id);
  if (members.length >= 2) throw new GameError('Este casal já está completo.');
  me.couple_id = couple.id;
  for (const m of members) {
    pushNotification(db, couple.id, m.id, 'partner_joined', '💑 CASAL FORMADO!', `${me.name} aceitou seu convite. Que comecem as missões!`);
  }
}

export function createMission(db: DB, uid: string, input: NewMissionInput) {
  const { me, coupleId } = requireCouple(db, uid);
  const members = coupleMembers(db, coupleId);
  if (members.length < 2) throw new GameError('Convide seu parceiro antes de criar missões.');
  if (!members.some((m) => m.id === input.assigned_to)) throw new GameError('Responsável inválido.');
  const title = input.title.trim();
  if (title.length < 3) throw new GameError('Dê um nome à missão (mínimo 3 letras).');
  if (!DIFFICULTIES[input.difficulty]) throw new GameError('Dificuldade inválida.');
  if (input.points < 0 || input.points > 10000 || input.hearts < 0 || input.hearts > 100) throw new GameError('Recompensa fora do limite.');
  if (input.deadline && new Date(input.deadline).getTime() < Date.now()) throw new GameError('O prazo precisa estar no futuro.');
  const m: Mission = {
    id: uuid(),
    couple_id: coupleId,
    created_by: uid,
    assigned_to: input.assigned_to,
    title,
    description: input.description.trim(),
    category: input.category,
    location_name: input.location_name,
    lat: input.lat,
    lng: input.lng,
    deadline: input.deadline,
    difficulty: input.difficulty,
    xp: DIFFICULTIES[input.difficulty].xp,
    points: Math.round(input.points),
    hearts: Math.round(input.hearts),
    photo_url: input.photo_url,
    status: 'new',
    review_note: null,
    created_at: now(),
    started_at: null,
    completed_at: null,
    approved_at: null,
  };
  db.missions.push(m);
  if (input.assigned_to !== uid) {
    pushNotification(db, coupleId, input.assigned_to, 'mission_new', '🚨 NOVA MISSÃO DESBLOQUEADA!', `${me.name} te enviou: ${title}`, m.id);
  }
  return m.id;
}

function isExpired(m: Mission) {
  return (m.status === 'new' || m.status === 'in_progress') && !!m.deadline && new Date(m.deadline).getTime() < Date.now();
}

export function missionAction(db: DB, uid: string, id: string, action: MissionAction, note?: string) {
  const { me, coupleId } = requireCouple(db, uid);
  const m = db.missions.find((x) => x.id === id && x.couple_id === coupleId);
  if (!m) throw new GameError('Missão não encontrada.');
  const approver = coupleMembers(db, coupleId).find((p) => p.id !== m.assigned_to);
  if (isExpired(m)) {
    m.status = 'expired';
    throw new GameError('O prazo desta missão já acabou.');
  }
  switch (action) {
    case 'start':
      if (m.assigned_to !== uid) throw new GameError('Só o responsável pode iniciar a missão.');
      if (m.status !== 'new') throw new GameError('Esta missão já foi iniciada.');
      m.status = 'in_progress';
      m.started_at = now();
      return;
    case 'complete':
      if (m.assigned_to !== uid) throw new GameError('Só o responsável pode concluir a missão.');
      if (m.status !== 'new' && m.status !== 'in_progress') throw new GameError('Esta missão não pode ser concluída agora.');
      m.status = 'completed';
      m.completed_at = now();
      m.started_at ??= m.completed_at;
      m.review_note = note?.trim() || null;
      if (approver) {
        pushNotification(db, coupleId, approver.id, 'mission_completed', '✅ MISSÃO CONCLUÍDA!', `${me.name} concluiu "${m.title}". Confirme para liberar a recompensa.`, m.id);
      }
      return;
    case 'approve': {
      if (!approver || approver.id !== uid) throw new GameError('Só seu parceiro pode aprovar esta missão.');
      if (m.status !== 'completed') throw new GameError('A missão ainda não foi concluída.');
      m.status = 'approved';
      m.approved_at = now();
      const hero = profileOf(db, m.assigned_to);
      const oldLevel = levelInfo(hero.xp).level;
      const oldPoints = hero.points;
      const oldHearts = hero.hearts;
      hero.xp += m.xp;
      hero.points += m.points;
      hero.hearts += m.hearts;
      db.scoreEvents.push({ id: uuid(), couple_id: coupleId, user_id: hero.id, xp: m.xp, points: m.points, hearts: m.hearts, reason: `Missão: ${m.title}`, mission_id: m.id, redemption_id: null, created_at: now() });
      pushNotification(db, coupleId, hero.id, 'mission_approved', '🏆 MISSÃO APROVADA!', `Você ganhou ${m.xp} XP, ${m.points} pontos e ${m.hearts} ❤️ em "${m.title}".`, m.id);
      const lvl = levelInfo(hero.xp);
      if (lvl.level > oldLevel) {
        pushNotification(db, coupleId, hero.id, 'level_up', `⬆️ NÍVEL ${lvl.level}!`, `Você agora é ${lvl.title}.`);
      }
      for (const r of db.rewards.filter((r) => r.couple_id === coupleId)) {
        const before = oldPoints >= r.cost_points && oldHearts >= r.cost_hearts;
        const after = hero.points >= r.cost_points && hero.hearts >= r.cost_hearts;
        if (!before && after) pushNotification(db, coupleId, hero.id, 'reward_unlocked', '🎁 RECOMPENSA DESBLOQUEADA!', `Você já pode resgatar: ${r.title}`);
      }
      return;
    }
    case 'reject':
      if (!approver || approver.id !== uid) throw new GameError('Só seu parceiro pode devolver esta missão.');
      if (m.status !== 'completed') throw new GameError('A missão ainda não foi concluída.');
      m.status = 'in_progress';
      m.completed_at = null;
      m.review_note = note?.trim() || null;
      pushNotification(db, coupleId, m.assigned_to, 'mission_rejected', '↩️ MISSÃO DEVOLVIDA', `${me.name} pediu ajustes em "${m.title}"${m.review_note ? `: ${m.review_note}` : '.'}`, m.id);
      return;
  }
}

export function deleteMission(db: DB, uid: string, id: string) {
  const { coupleId } = requireCouple(db, uid);
  const m = db.missions.find((x) => x.id === id && x.couple_id === coupleId);
  if (!m) throw new GameError('Missão não encontrada.');
  if (m.created_by !== uid) throw new GameError('Só quem criou pode cancelar a missão.');
  if (m.status === 'approved') throw new GameError('Missões aprovadas ficam no histórico.');
  db.missions = db.missions.filter((x) => x.id !== id);
  db.notifications = db.notifications.filter((n) => n.mission_id !== id);
}

export function expireMissions(db: DB, uid: string) {
  const me = profileOf(db, uid);
  if (!me.couple_id) return;
  for (const m of db.missions) if (m.couple_id === me.couple_id && isExpired(m)) m.status = 'expired';
}

export function createReward(db: DB, uid: string, input: NewRewardInput) {
  const { coupleId } = requireCouple(db, uid);
  if (input.title.trim().length < 2) throw new GameError('Dê um nome ao prêmio.');
  if (input.cost_points < 0 || input.cost_hearts < 0) throw new GameError('Custo inválido.');
  db.rewards.push({ id: uuid(), couple_id: coupleId, created_by: uid, title: input.title.trim(), description: input.description.trim(), icon: input.icon || '🎁', cost_points: Math.round(input.cost_points), cost_hearts: Math.round(input.cost_hearts), created_at: now() });
}

export function deleteReward(db: DB, uid: string, id: string) {
  const { coupleId } = requireCouple(db, uid);
  db.rewards = db.rewards.filter((r) => !(r.id === id && r.couple_id === coupleId));
}

export function redeemReward(db: DB, uid: string, id: string) {
  const { me, coupleId } = requireCouple(db, uid);
  const r = db.rewards.find((x) => x.id === id && x.couple_id === coupleId);
  if (!r) throw new GameError('Recompensa não encontrada.');
  if (me.points < r.cost_points || me.hearts < r.cost_hearts) throw new GameError('Saldo insuficiente para este prêmio.');
  me.points -= r.cost_points;
  me.hearts -= r.cost_hearts;
  const red: Redemption = { id: uuid(), couple_id: coupleId, reward_id: r.id, user_id: uid, title: r.title, icon: r.icon, cost_points: r.cost_points, cost_hearts: r.cost_hearts, status: 'pending', created_at: now(), delivered_at: null };
  db.redemptions.push(red);
  db.scoreEvents.push({ id: uuid(), couple_id: coupleId, user_id: uid, xp: 0, points: -r.cost_points, hearts: -r.cost_hearts, reason: `Resgate: ${r.title}`, mission_id: null, redemption_id: red.id, created_at: now() });
  const partner = partnerOf(db, uid);
  if (partner) pushNotification(db, coupleId, partner.id, 'reward_redeemed', '🎁 PRÊMIO RESGATADO!', `${me.name} resgatou "${r.title}". Hora de entregar!`);
}

export function deliverRedemption(db: DB, uid: string, id: string) {
  const { me, coupleId } = requireCouple(db, uid);
  const red = db.redemptions.find((x) => x.id === id && x.couple_id === coupleId);
  if (!red) throw new GameError('Resgate não encontrado.');
  if (red.user_id === uid) throw new GameError('Quem entrega o prêmio é seu parceiro.');
  if (red.status !== 'pending') throw new GameError('Este prêmio já foi entregue.');
  red.status = 'delivered';
  red.delivered_at = now();
  pushNotification(db, coupleId, red.user_id, 'reward_delivered', '💝 PRÊMIO ENTREGUE!', `${me.name} marcou "${red.title}" como entregue.`);
}

export function unlockAchievement(db: DB, uid: string, code: string) {
  const { coupleId } = requireCouple(db, uid);
  if (db.achievements.some((a) => a.user_id === uid && a.code === code)) return;
  db.achievements.push({ id: uuid(), couple_id: coupleId, user_id: uid, code, unlocked_at: now() });
}

/** Tudo que o usuário pode ver: apenas o próprio casal (mesma regra das políticas RLS). */
export function snapshot(db: DB, uid: string): AppData | null {
  const me = db.profiles.find((p) => p.id === uid);
  if (!me) return null;
  const cid = me.couple_id;
  const own = <T extends { couple_id: string }>(arr: T[]) => (cid ? arr.filter((x) => x.couple_id === cid) : []);
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  return clone({
    me,
    partner: cid ? db.profiles.find((p) => p.couple_id === cid && p.id !== uid) ?? null : null,
    couple: cid ? db.couples.find((c) => c.id === cid) ?? null : null,
    missions: own(db.missions),
    rewards: own(db.rewards),
    redemptions: own(db.redemptions),
    scoreEvents: own(db.scoreEvents),
    achievements: own(db.achievements),
    notifications: db.notifications.filter((n) => n.user_id === uid && n.couple_id === cid),
  });
}
