/**
 * MODO DEMONSTRAÇÃO — usado quando o Supabase não está configurado.
 * Os dados ficam apenas no localStorage deste navegador. Cada aba pode ter
 * uma sessão diferente, então dá para testar os dois parceiros lado a lado.
 */
import * as E from './engine';
import { GameError, type Backend } from './types';

const DB_KEY = 'lq.demo.db';
const SESSION_KEY = 'lq.demo.session';
const LAST_KEY = 'lq.demo.lastSession';

const bus = new EventTarget();

function read(): E.DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    return raw ? { ...E.emptyDB(), ...JSON.parse(raw) } : E.emptyDB();
  } catch {
    return E.emptyDB();
  }
}

function write(db: E.DB) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    throw new GameError('Armazenamento do navegador cheio. Tente usar fotos menores.');
  }
  bus.dispatchEvent(new Event('change'));
}

async function hash(text: string) {
  const data = new TextEncoder().encode(`lovequest:${text}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function session(): string | null {
  return sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(LAST_KEY);
}

function setSession(uid: string | null) {
  if (uid) {
    sessionStorage.setItem(SESSION_KEY, uid);
    localStorage.setItem(LAST_KEY, uid);
  } else {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LAST_KEY);
  }
  bus.dispatchEvent(new Event('auth'));
}

function mutate<T>(fn: (db: E.DB, uid: string) => T): Promise<T> {
  const uid = session();
  if (!uid) return Promise.reject(new GameError('Sessão expirada. Entre novamente.'));
  const db = read();
  const before = JSON.stringify(db);
  // só grava se algo mudou: evita sobrescrever alterações feitas por outra aba
  const save = () => JSON.stringify(db) !== before && write(db);
  try {
    const out = fn(db, uid);
    save();
    return Promise.resolve(out);
  } catch (e) {
    // mesmo com erro, persiste efeitos colaterais como marcar missão expirada
    save();
    return Promise.reject(e);
  }
}

export function createLocalBackend(): Backend {
  return {
    mode: 'demo',
    async currentUserId() {
      const uid = session();
      if (uid && !read().users.some((u) => u.id === uid)) {
        setSession(null);
        return null;
      }
      if (uid) sessionStorage.setItem(SESSION_KEY, uid);
      return uid;
    },
    async signUp(name, email, password) {
      const db = read();
      const mail = email.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(mail)) throw new GameError('E-mail inválido.');
      if (password.length < 6) throw new GameError('A senha precisa ter pelo menos 6 caracteres.');
      if (!name.trim()) throw new GameError('Informe seu nome.');
      if (db.users.some((u) => u.email === mail)) throw new GameError('Este e-mail já está cadastrado.');
      const id = E.uuid();
      db.users.push({ id, email: mail, passHash: await hash(password) });
      E.createProfile(db, id, name);
      write(db);
      setSession(id);
      return { needsConfirmation: false };
    },
    async signIn(email, password) {
      const db = read();
      const u = db.users.find((x) => x.email === email.trim().toLowerCase());
      if (!u || u.passHash !== (await hash(password))) throw new GameError('E-mail ou senha incorretos.');
      setSession(u.id);
    },
    async signOut() {
      setSession(null);
    },
    subscribe(_coupleId, cb) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === DB_KEY) cb();
      };
      bus.addEventListener('change', cb);
      window.addEventListener('storage', onStorage);
      return () => {
        bus.removeEventListener('change', cb);
        window.removeEventListener('storage', onStorage);
      };
    },
    onAuthChange(cb) {
      bus.addEventListener('auth', cb);
      return () => bus.removeEventListener('auth', cb);
    },
    async load() {
      const uid = session();
      return uid ? E.snapshot(read(), uid) : null;
    },
    updateProfile: (patch) =>
      mutate((db, uid) => {
        const p = db.profiles.find((x) => x.id === uid)!;
        if (patch.name !== undefined) {
          if (!patch.name.trim()) throw new GameError('O nome não pode ficar vazio.');
          p.name = patch.name.trim();
        }
        if (patch.avatar_url !== undefined) p.avatar_url = patch.avatar_url;
      }),
    createCouple: () => mutate((db, uid) => void E.createCouple(db, uid)),
    joinCouple: (code) =>
      mutate((db, uid) => E.joinCouple(db, uid, code)).catch((e: Error) => {
        if (/inválido/.test(e.message)) {
          throw new GameError('Código não encontrado neste aparelho. No modo demonstração o código só funciona no mesmo celular/navegador — para conectar dois celulares é preciso configurar o Supabase.');
        }
        throw e;
      }),
    updateCouple: (patch) =>
      mutate((db, uid) => {
        const me = db.profiles.find((x) => x.id === uid)!;
        const c = db.couples.find((x) => x.id === me.couple_id);
        if (!c) throw new GameError('Casal não encontrado.');
        if (patch.name !== undefined) c.name = patch.name;
        if (patch.photo_url !== undefined) c.photo_url = patch.photo_url;
      }),
    createMission: (input) => mutate((db, uid) => E.createMission(db, uid, input)),
    missionAction: (id, action, note) => mutate((db, uid) => E.missionAction(db, uid, id, action, note)),
    deleteMission: (id) => mutate((db, uid) => E.deleteMission(db, uid, id)),
    expireMissions: () => mutate((db, uid) => E.expireMissions(db, uid)),
    createReward: (input) => mutate((db, uid) => E.createReward(db, uid, input)),
    deleteReward: (id) => mutate((db, uid) => E.deleteReward(db, uid, id)),
    redeemReward: (id) => mutate((db, uid) => E.redeemReward(db, uid, id)),
    deliverRedemption: (id) => mutate((db, uid) => E.deliverRedemption(db, uid, id)),
    markNotificationsRead: (ids) =>
      mutate((db, uid) => {
        for (const n of db.notifications) if (n.user_id === uid && ids.includes(n.id)) n.read = true;
      }),
    notify: (userId, type, title, body, missionId = null) =>
      mutate((db, uid) => {
        const me = db.profiles.find((x) => x.id === uid)!;
        const target = db.profiles.find((x) => x.id === userId);
        if (!me.couple_id || !target || target.couple_id !== me.couple_id) throw new GameError('Destinatário inválido.');
        E.pushNotification(db, me.couple_id, userId, type, title, body, missionId);
      }),
    unlockAchievement: (code) => mutate((db, uid) => E.unlockAchievement(db, uid, code)),
  };
}
