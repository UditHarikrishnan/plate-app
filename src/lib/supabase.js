import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Your Supabase project. The publishable key is meant to live inside the app:
// the database security rules decide what each person can see.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://hldiqukavjstkoxhsgqu.supabase.co';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_kJ2TxMa60CibPeDD4U013A_E3DddtK4';

export const supabase = createClient(url, key, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Keep the login fresh only while the app is open.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

// Turn on once the scan-plate function and its API key are set up in Supabase.
export const AI_SCAN_ENABLED = false;

const BUCKET = 'plates';

export function photoUrl(path) {
  if (!path) return null;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function uploadPhoto(userId, uri) {
  const res = await fetch(uri);
  const body = await res.arrayBuffer();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

export async function deletePhoto(path) {
  if (!path) return;
  await supabase.storage.from(BUCKET).remove([path]);
}

// Turn Supabase errors into short messages people understand.
export function friendlyError(e) {
  const msg = (e && (e.message || e.error_description)) || String(e || '');
  if (/Invalid login credentials/i.test(msg)) return 'Wrong email or password.';
  if (/already registered/i.test(msg)) return 'That email already has an account. Try signing in.';
  if (/Password should be/i.test(msg)) return 'Password needs at least 6 characters.';
  if (/Email not confirmed/i.test(msg)) return 'Confirm your email first. Check your inbox.';
  if (/No circle with that code/i.test(msg)) return 'No circle with that code. Check it and try again.';
  if (/Network request failed|fetch/i.test(msg)) return 'No connection. Check your internet and try again.';
  return msg || 'Something went wrong. Try again.';
}

// Send a photo (base64 JPEG) to the AI scanner on the server.
export async function scanPlate(base64) {
  const { data, error } = await supabase.functions.invoke('scan-plate', { body: { image: base64 } });
  if (error) {
    let msg = '';
    try { msg = (await error.context?.json())?.error; } catch (e) {}
    throw new Error(msg || 'The scanner could not read that photo.');
  }
  return data;
}
