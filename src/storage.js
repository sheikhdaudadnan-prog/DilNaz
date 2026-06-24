// ============================================================================
// DilNaz storage shim
// ----------------------------------------------------------------------------
// The app component calls window.storage.get/set/delete/list (same API the
// prototype used). This shim implements that API two ways:
//
//   • LOCAL mode (default, no setup): persists to the browser's localStorage.
//     Perfect for the Path-A workflow demo — register, screen, refer, diagnose,
//     analytics — all on one device, no account, works offline.
//
//   • SUPABASE mode (when VITE_SUPABASE_URL + key are set): the same calls
//     read/write a shared `app_kv` table so the screener's phone and the
//     ophthalmologist's screen see the same data across devices.
//
// Switching modes needs no code change — just fill in .env and redeploy.
// ============================================================================

import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const MODE = URL && KEY ? 'supabase' : 'local';

let supabase = null;
if (MODE === 'supabase') supabase = createClient(URL, KEY);

// ---- LOCAL implementation --------------------------------------------------
const local = {
  async get(key) {
    const v = localStorage.getItem(key);
    return v == null ? null : { key, value: v, shared: false };
  },
  async set(key, value) {
    localStorage.setItem(key, value);
    return { key, value, shared: false };
  },
  async delete(key) {
    localStorage.removeItem(key);
    return { key, deleted: true, shared: false };
  },
  async list(prefix = '') {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix));
    return { keys, prefix, shared: false };
  },
};

// ---- SUPABASE implementation (shared key-value table) ----------------------
// One-time SQL (run in Supabase SQL editor):
//   create table app_kv (key text primary key, value text, updated_at timestamptz default now());
//   alter table app_kv enable row level security;
//   create policy "kv all" on app_kv for all using (true) with check (true);
// (Permissive policy is fine for the pilot; tighten before real patient data.)
const remote = {
  async get(key) {
    const { data } = await supabase.from('app_kv').select('value').eq('key', key).maybeSingle();
    return data ? { key, value: data.value, shared: true } : null;
  },
  async set(key, value) {
    await supabase.from('app_kv').upsert({ key, value, updated_at: new Date().toISOString() });
    return { key, value, shared: true };
  },
  async delete(key) {
    await supabase.from('app_kv').delete().eq('key', key);
    return { key, deleted: true, shared: true };
  },
  async list(prefix = '') {
    const { data } = await supabase.from('app_kv').select('key').like('key', `${prefix}%`);
    return { keys: (data || []).map(r => r.key), prefix, shared: true };
  },
};

// Expose on window so the app's existing window.storage.* calls work unchanged.
if (typeof window !== 'undefined') {
  window.storage = MODE === 'supabase' ? remote : local;
  window.__DILNAZ_MODE = MODE;
}

export default MODE === 'supabase' ? remote : local;
