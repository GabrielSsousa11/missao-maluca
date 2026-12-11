import type { CategoryId, Difficulty, Mission, MissionStatus, Profile } from './types';

export const CATEGORIES: Record<CategoryId, { label: string; icon: string; color: string }> = {
  romance: { label: 'Romance', icon: '❤️', color: '#ff2d95' },
  daily: { label: 'Tarefas do dia a dia', icon: '🛒', color: '#22d3ee' },
  food: { label: 'Comida e delivery', icon: '🍔', color: '#fbbf24' },
  home: { label: 'Casa', icon: '🧹', color: '#34d399' },
  surprise: { label: 'Surpresas', icon: '🎁', color: '#c084fc' },
  street: { label: 'Rua e compromissos', icon: '🚗', color: '#60a5fa' },
  together: { label: 'Momentos a dois', icon: '💑', color: '#fb7185' },
};
export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

export const DIFFICULTIES: Record<Difficulty, { label: string; xp: number; stars: number }> = {
  1: { label: 'Fácil', xp: 50, stars: 1 },
  2: { label: 'Médio', xp: 100, stars: 2 },
  3: { label: 'Difícil', xp: 200, stars: 3 },
  4: { label: 'Lendária', xp: 400, stars: 4 },
};

export const STATUS: Record<MissionStatus, { label: string; color: string }> = {
  new: { label: 'Nova missão', color: '#ff2d95' },
  in_progress: { label: 'Em andamento', color: '#22d3ee' },
  completed: { label: 'Concluída', color: '#fbbf24' },
  approved: { label: 'Aprovada', color: '#34d399' },
  expired: { label: 'Expirada', color: '#6b7280' },
};

export const LEVELS = [
  { level: 1, title: 'Iniciante', minXp: 0 },
  { level: 2, title: 'Parceiro dedicado', minXp: 300 },
  { level: 3, title: 'Especialista em agradar', minXp: 800 },
  { level: 4, title: 'Mestre das missões', minXp: 1600 },
  { level: 5, title: 'Lenda do relacionamento', minXp: 3000 },
];

export function levelInfo(xp: number) {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i].minXp) idx = i;
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1] ?? null;
  const progress = next ? (xp - cur.minXp) / (next.minXp - cur.minXp) : 1;
  return { ...cur, next, progress: Math.max(0, Math.min(1, progress)), toNext: next ? next.minXp - xp : 0 };
}

/** Status real considerando o prazo (missões vencidas viram "expirada"). */
export function effectiveStatus(m: Mission, now = Date.now()): MissionStatus {
  if ((m.status === 'new' || m.status === 'in_progress') && m.deadline && new Date(m.deadline).getTime() < now) {
    return 'expired';
  }
  return m.status;
}

export function isActive(m: Mission, now = Date.now()) {
  const s = effectiveStatus(m, now);
  return s === 'new' || s === 'in_progress' || s === 'completed';
}

/** Quem confirma a missão: o membro do casal que NÃO é o responsável. */
export function approverId(m: Mission, me: Profile, partner: Profile | null): string | null {
  if (m.assigned_to === me.id) return partner?.id ?? null;
  return me.id;
}

export interface AchievementDef {
  code: string;
  icon: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { code: 'first_mission', icon: '🎯', title: 'Primeira missão', description: 'Tenha 1 missão aprovada.' },
  { code: 'five_missions', icon: '🔥', title: 'Em chamas', description: 'Tenha 5 missões aprovadas.' },
  { code: 'twenty_missions', icon: '💎', title: 'Imparável', description: 'Tenha 20 missões aprovadas.' },
  { code: 'romantic', icon: '🌹', title: 'Romântico incurável', description: 'Conclua 3 missões de Romance.' },
  { code: 'chef', icon: '👨‍🍳', title: 'Rei do delivery', description: 'Conclua 3 missões de Comida.' },
  { code: 'home_hero', icon: '🏠', title: 'Herói do lar', description: 'Conclua 3 missões de Casa.' },
  { code: 'legend_mission', icon: '🐉', title: 'Caçador de lendas', description: 'Conclua uma missão Lendária.' },
  { code: 'quest_giver', icon: '📜', title: 'Mestre de missões', description: 'Crie 10 missões para seu parceiro.' },
  { code: 'level_3', icon: '⭐', title: 'Especialista', description: 'Alcance o nível 3.' },
  { code: 'level_5', icon: '👑', title: 'Lenda', description: 'Alcance o nível 5.' },
  { code: 'first_reward', icon: '🎁', title: 'Primeiro prêmio', description: 'Resgate sua primeira recompensa.' },
  { code: 'heart_collector', icon: '💖', title: 'Colecionador de corações', description: 'Ganhe 50 corações no total.' },
];

export function computeAchievements(userId: string, profile: Profile, missions: Mission[], redemptionsCount: number, heartsEarned: number): string[] {
  const approved = missions.filter((m) => m.assigned_to === userId && m.status === 'approved');
  const byCat = (c: CategoryId) => approved.filter((m) => m.category === c).length;
  const created = missions.filter((m) => m.created_by === userId && m.assigned_to !== userId).length;
  const lvl = levelInfo(profile.xp).level;
  const out: string[] = [];
  if (approved.length >= 1) out.push('first_mission');
  if (approved.length >= 5) out.push('five_missions');
  if (approved.length >= 20) out.push('twenty_missions');
  if (byCat('romance') >= 3) out.push('romantic');
  if (byCat('food') >= 3) out.push('chef');
  if (byCat('home') >= 3) out.push('home_hero');
  if (approved.some((m) => m.difficulty === 4)) out.push('legend_mission');
  if (created >= 10) out.push('quest_giver');
  if (lvl >= 3) out.push('level_3');
  if (lvl >= 5) out.push('level_5');
  if (redemptionsCount >= 1) out.push('first_reward');
  if (heartsEarned >= 50) out.push('heart_collector');
  return out;
}

export const MISSION_TEMPLATES: { title: string; description: string; category: CategoryId; difficulty: Difficulty; points: number; hearts: number }[] = [
  { title: 'TRAGA UM CAFÉ PARA ELA', description: 'Um café gelado, por favor. Estou com muito sono.', category: 'food', difficulty: 1, points: 30, hearts: 2 },
  { title: 'BUSQUE A ROUPA NA LAVANDERIA', description: 'Por favooooor!', category: 'street', difficulty: 2, points: 50, hearts: 2 },
  { title: 'MISSÃO SURPRESA', description: 'Prepare algo especial para hoje à noite.', category: 'surprise', difficulty: 3, points: 120, hearts: 5 },
  { title: 'OPERAÇÃO JANTAR', description: 'Escolha um restaurante e organize nosso jantar.', category: 'together', difficulty: 3, points: 100, hearts: 4 },
];

export const REWARD_TEMPLATES = [
  { title: 'Escolher o próximo filme', icon: '🎬', cost_points: 100, cost_hearts: 0 },
  { title: 'Ganhar uma massagem', icon: '💆', cost_points: 250, cost_hearts: 3 },
  { title: 'Um jantar especial', icon: '🍷', cost_points: 500, cost_hearts: 5 },
  { title: 'Um encontro surpresa', icon: '🌃', cost_points: 700, cost_hearts: 8 },
  { title: 'Um presente escolhido pelo parceiro', icon: '🎁', cost_points: 1000, cost_hearts: 10 },
];

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Boa madrugada';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function firstName(name: string | undefined | null) {
  return (name ?? '').trim().split(/\s+/)[0] || 'Jogador';
}
