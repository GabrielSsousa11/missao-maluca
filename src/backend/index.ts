import { createLocalBackend } from './local';
import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = !!(url && key && !url.includes('SEU-PROJETO'));

export const backend: Backend = supabaseConfigured ? createSupabaseBackend(url!, key!) : createLocalBackend();

export { GameError } from './types';
export type { Backend } from './types';
