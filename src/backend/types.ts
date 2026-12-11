import type { AppData, MissionAction, NewMissionInput, NewRewardInput } from '../lib/types';

export interface Backend {
  mode: 'supabase' | 'demo';
  currentUserId(): Promise<string | null>;
  signUp(name: string, email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Dispara quando dados ou sessão mudam (realtime / outra aba). */
  subscribe(coupleId: string | null, cb: () => void): () => void;
  onAuthChange(cb: () => void): () => void;
  load(): Promise<AppData | null>;
  updateProfile(patch: { name?: string; avatar_url?: string | null }): Promise<void>;
  createCouple(): Promise<void>;
  joinCouple(code: string): Promise<void>;
  updateCouple(patch: { name?: string | null; photo_url?: string | null }): Promise<void>;
  createMission(input: NewMissionInput): Promise<string>;
  missionAction(id: string, action: MissionAction, note?: string): Promise<void>;
  deleteMission(id: string): Promise<void>;
  expireMissions(): Promise<void>;
  createReward(input: NewRewardInput): Promise<void>;
  deleteReward(id: string): Promise<void>;
  redeemReward(id: string): Promise<void>;
  deliverRedemption(id: string): Promise<void>;
  markNotificationsRead(ids: string[]): Promise<void>;
  notify(userId: string, type: string, title: string, body: string, missionId?: string | null): Promise<void>;
  unlockAchievement(code: string): Promise<void>;
}

export class GameError extends Error {}
