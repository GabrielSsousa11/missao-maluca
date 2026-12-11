export type MissionStatus = 'new' | 'in_progress' | 'completed' | 'approved' | 'expired';
export type CategoryId = 'romance' | 'daily' | 'food' | 'home' | 'surprise' | 'street' | 'together';
export type Difficulty = 1 | 2 | 3 | 4;

export interface Profile {
  id: string;
  name: string;
  avatar_url: string | null;
  couple_id: string | null;
  xp: number;
  points: number;
  hearts: number;
  created_at: string;
}

export interface Couple {
  id: string;
  invite_code: string;
  name: string | null;
  photo_url: string | null;
  created_by: string;
  created_at: string;
}

export interface Mission {
  id: string;
  couple_id: string;
  created_by: string;
  assigned_to: string;
  title: string;
  description: string;
  category: CategoryId;
  location_name: string | null;
  lat: number | null;
  lng: number | null;
  deadline: string | null;
  difficulty: Difficulty;
  xp: number;
  points: number;
  hearts: number;
  photo_url: string | null;
  status: MissionStatus;
  review_note: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  approved_at: string | null;
}

export interface Reward {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  description: string;
  icon: string;
  cost_points: number;
  cost_hearts: number;
  created_at: string;
}

export interface Redemption {
  id: string;
  couple_id: string;
  reward_id: string | null;
  user_id: string;
  title: string;
  icon: string;
  cost_points: number;
  cost_hearts: number;
  status: 'pending' | 'delivered';
  created_at: string;
  delivered_at: string | null;
}

export interface ScoreEvent {
  id: string;
  couple_id: string;
  user_id: string;
  xp: number;
  points: number;
  hearts: number;
  reason: string;
  mission_id: string | null;
  redemption_id: string | null;
  created_at: string;
}

export interface Achievement {
  id: string;
  couple_id: string;
  user_id: string;
  code: string;
  unlocked_at: string;
}

export type NotificationType =
  | 'mission_new'
  | 'mission_completed'
  | 'mission_approved'
  | 'mission_rejected'
  | 'mission_deadline'
  | 'reward_unlocked'
  | 'reward_redeemed'
  | 'reward_delivered'
  | 'level_up'
  | 'achievement'
  | 'partner_joined';

export interface AppNotification {
  id: string;
  couple_id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  mission_id: string | null;
  read: boolean;
  created_at: string;
}

export interface AppData {
  me: Profile;
  partner: Profile | null;
  couple: Couple | null;
  missions: Mission[];
  rewards: Reward[];
  redemptions: Redemption[];
  scoreEvents: ScoreEvent[];
  achievements: Achievement[];
  notifications: AppNotification[];
}

export interface NewMissionInput {
  title: string;
  description: string;
  category: CategoryId;
  assigned_to: string;
  location_name: string | null;
  lat: number | null;
  lng: number | null;
  deadline: string | null;
  difficulty: Difficulty;
  points: number;
  hearts: number;
  photo_url: string | null;
}

export interface NewRewardInput {
  title: string;
  description: string;
  icon: string;
  cost_points: number;
  cost_hearts: number;
}

export type MissionAction = 'start' | 'complete' | 'approve' | 'reject';
