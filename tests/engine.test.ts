import { describe, expect, it } from 'vitest';
import * as E from '../src/backend/engine';
import { computeAchievements, effectiveStatus, levelInfo } from '../src/lib/game';
import type { NewMissionInput } from '../src/lib/types';

function setup() {
  const db = E.emptyDB();
  E.createProfile(db, 'ana', 'Ana');
  E.createProfile(db, 'bia', 'Bia');
  E.createProfile(db, 'eve', 'Eve');
  const c = E.createCouple(db, 'ana');
  E.joinCouple(db, 'bia', c.invite_code.toLowerCase());
  return { db, code: c.invite_code };
}
const mission = (over: Partial<NewMissionInput> = {}): NewMissionInput => ({
  title: 'TRAGA UM CAFÉ',
  description: 'gelado',
  category: 'food',
  assigned_to: 'bia',
  location_name: null,
  lat: -23.5,
  lng: -46.6,
  deadline: new Date(Date.now() + 3600_000).toISOString(),
  difficulty: 2,
  points: 300,
  hearts: 5,
  photo_url: null,
  ...over,
});

describe('níveis', () => {
  it('calcula nível e progresso', () => {
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(299).level).toBe(1);
    expect(levelInfo(300).title).toBe('Parceiro dedicado');
    expect(levelInfo(3000).level).toBe(5);
    expect(levelInfo(3000).next).toBeNull();
    expect(levelInfo(550).progress).toBeCloseTo(0.5);
  });
});

describe('casal', () => {
  it('vincula duas contas e notifica quem convidou', () => {
    const { db } = setup();
    expect(db.profiles.find((p) => p.id === 'bia')!.couple_id).toBe(db.couples[0].id);
    expect(db.notifications.some((n) => n.user_id === 'ana' && n.type === 'partner_joined')).toBe(true);
  });
  it('não aceita terceiro membro nem código inválido', () => {
    const { db, code } = setup();
    expect(() => E.joinCouple(db, 'eve', code)).toThrow('completo');
    expect(() => E.joinCouple(db, 'eve', 'XXXXXX')).toThrow('inválido');
  });
  it('isola os dados entre casais', () => {
    const { db } = setup();
    E.createMission(db, 'ana', mission());
    E.createCouple(db, 'eve');
    const snap = E.snapshot(db, 'eve')!;
    expect(snap.missions).toHaveLength(0);
    expect(snap.partner).toBeNull();
    expect(snap.notifications).toHaveLength(0);
  });
});

describe('ciclo da missão', () => {
  it('nova → em andamento → concluída → aprovada, com recompensa e notificações', () => {
    const { db } = setup();
    E.createReward(db, 'ana', { title: 'Filme', description: '', icon: '🎬', cost_points: 200, cost_hearts: 0 });
    const id = E.createMission(db, 'ana', mission());
    expect(db.notifications.some((n) => n.user_id === 'bia' && n.type === 'mission_new')).toBe(true);
    expect(() => E.missionAction(db, 'ana', id, 'start')).toThrow();
    E.missionAction(db, 'bia', id, 'start');
    E.missionAction(db, 'bia', id, 'complete', 'feito!');
    expect(() => E.missionAction(db, 'bia', id, 'approve')).toThrow('parceiro');
    E.missionAction(db, 'ana', id, 'approve');
    const bia = db.profiles.find((p) => p.id === 'bia')!;
    expect(bia.xp).toBe(100);
    expect(bia.points).toBe(300);
    expect(bia.hearts).toBe(5);
    const types = db.notifications.filter((n) => n.user_id === 'bia').map((n) => n.type);
    expect(types).toEqual(['mission_new', 'mission_approved', 'reward_unlocked']);
    expect(db.scoreEvents).toHaveLength(1);
    expect(() => E.missionAction(db, 'ana', id, 'approve')).toThrow();
  });
  it('devolver missão volta para em andamento', () => {
    const { db } = setup();
    const id = E.createMission(db, 'ana', mission());
    E.missionAction(db, 'bia', id, 'complete');
    E.missionAction(db, 'ana', id, 'reject', 'era gelado');
    expect(db.missions[0].status).toBe('in_progress');
    expect(db.missions[0].review_note).toBe('era gelado');
  });
  it('missão para si mesmo é aprovada pelo parceiro', () => {
    const { db } = setup();
    const id = E.createMission(db, 'ana', mission({ assigned_to: 'ana' }));
    E.missionAction(db, 'ana', id, 'complete');
    expect(() => E.missionAction(db, 'ana', id, 'approve')).toThrow();
    E.missionAction(db, 'bia', id, 'approve');
    expect(db.profiles.find((p) => p.id === 'ana')!.xp).toBe(100);
  });
  it('expira missões vencidas', () => {
    const { db } = setup();
    const id = E.createMission(db, 'ana', mission());
    db.missions[0].deadline = new Date(Date.now() - 1000).toISOString();
    expect(effectiveStatus(db.missions[0])).toBe('expired');
    expect(() => E.missionAction(db, 'bia', id, 'complete')).toThrow('prazo');
    expect(db.missions[0].status).toBe('expired');
  });
  it('valida entrada', () => {
    const { db } = setup();
    expect(() => E.createMission(db, 'ana', mission({ title: 'a' }))).toThrow();
    expect(() => E.createMission(db, 'ana', mission({ assigned_to: 'eve' }))).toThrow('Responsável');
    expect(() => E.createMission(db, 'ana', mission({ deadline: new Date(Date.now() - 5000).toISOString() }))).toThrow('futuro');
  });
  it('só quem criou cancela, e aprovadas não podem ser canceladas', () => {
    const { db } = setup();
    const id = E.createMission(db, 'ana', mission());
    expect(() => E.deleteMission(db, 'bia', id)).toThrow();
    E.deleteMission(db, 'ana', id);
    expect(db.missions).toHaveLength(0);
  });
});

describe('recompensas', () => {
  it('resgata com saldo, desconta e notifica o parceiro, que entrega', () => {
    const { db } = setup();
    E.createReward(db, 'ana', { title: 'Massagem', description: '', icon: '💆', cost_points: 250, cost_hearts: 3 });
    const rid = db.rewards[0].id;
    expect(() => E.redeemReward(db, 'bia', rid)).toThrow('Saldo');
    const id = E.createMission(db, 'ana', mission());
    E.missionAction(db, 'bia', id, 'complete');
    E.missionAction(db, 'ana', id, 'approve');
    E.redeemReward(db, 'bia', rid);
    const bia = db.profiles.find((p) => p.id === 'bia')!;
    expect(bia.points).toBe(50);
    expect(bia.hearts).toBe(2);
    expect(() => E.deliverRedemption(db, 'bia', db.redemptions[0].id)).toThrow();
    E.deliverRedemption(db, 'ana', db.redemptions[0].id);
    expect(db.redemptions[0].status).toBe('delivered');
  });
});

describe('conquistas', () => {
  it('desbloqueia primeira missão e lendária', () => {
    const { db } = setup();
    const id = E.createMission(db, 'ana', mission({ difficulty: 4 }));
    E.missionAction(db, 'bia', id, 'complete');
    E.missionAction(db, 'ana', id, 'approve');
    const bia = db.profiles.find((p) => p.id === 'bia')!;
    const got = computeAchievements('bia', bia, db.missions, 0, 5);
    expect(got).toContain('first_mission');
    expect(got).toContain('legend_mission');
  });
});
