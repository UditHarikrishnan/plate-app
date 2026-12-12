import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, photoUrl, uploadPhoto, deletePhoto } from './lib/supabase';
import { dayKey } from './utils';

// All app data lives in Supabase. A copy is cached on the phone
// so the app opens instantly, then it refreshes from the cloud.

const OLD_LOCAL_KEY = 'plate-data-v1';
const DEFAULT_SETTINGS = { name: 'You', college: 'DCU', proteinGoal: 120, kcalGoal: 2000, weeklyBudget: 60 };

const toMeal = (r) => ({
  id: r.id,
  date: r.date,
  meal: r.meal,
  name: r.name,
  cost: Number(r.cost) || 0,
  protein: Number(r.protein) || 0,
  kcal: Number(r.kcal) || 0,
  photoPath: r.photo_path,
  photo: photoUrl(r.photo_path),
  shared: r.shared,
  at: Date.parse(r.created_at),
});

const toWorkout = (r) => ({
  id: r.id, date: r.date, type: r.type, minutes: r.minutes, note: r.note, at: Date.parse(r.created_at),
});

const toSettings = (p) => ({
  name: p.name, college: p.college, proteinGoal: p.protein_goal, kcalGoal: p.kcal_goal,
  weeklyBudget: Number(p.weekly_budget),
});

const StoreContext = createContext(null);

export function StoreProvider({ session, children }) {
  const uid = session.user.id;
  const cacheKey = `plate-cache-${uid}`;
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [meals, setMeals] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [circle, setCircle] = useState(null);
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [p, m, w, c] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).single(),
        supabase.from('meals').select('*').order('created_at'),
        supabase.from('workouts').select('*').order('created_at'),
        supabase.from('circle_members').select('circle_id, circles(id, name, code)').eq('user_id', uid).limit(1),
      ]);
      for (const r of [p, m, w, c]) if (r.error) throw r.error;
      setSettings(toSettings(p.data));
      setMeals(m.data.map(toMeal));
      setWorkouts(w.data.map(toWorkout));
      setCircle(c.data[0]?.circles || null);
      setSyncError('');
    } catch (e) {
      setSyncError('Could not reach Plate. Showing your last saved data.');
    }
  }, [uid]);

  // One-time move of data saved before accounts existed.
  const migrateOldData = useCallback(async () => {
    const flag = `plate-migrated-${uid}`;
    if (await AsyncStorage.getItem(flag)) return;
    const raw = await AsyncStorage.getItem(OLD_LOCAL_KEY);
    if (raw) {
      const old = JSON.parse(raw);
      for (const m of old.meals || []) {
        let photo_path = null;
        if (m.photo) {
          try { photo_path = await uploadPhoto(uid, m.photo); } catch (e) { photo_path = null; }
        }
        await supabase.from('meals').insert({
          date: m.date, meal: m.meal, name: m.name, cost: m.cost || 0, protein: m.protein || 0,
          kcal: m.kcal || 0, photo_path, shared: !!(m.shared && photo_path),
          created_at: new Date(m.at || Date.now()).toISOString(),
        });
      }
      for (const w of old.workouts || []) {
        await supabase.from('workouts').insert({
          date: w.date, type: w.type, minutes: w.minutes || 0, note: w.note || '',
          created_at: new Date(w.at || Date.now()).toISOString(),
        });
      }
    }
    await AsyncStorage.setItem(flag, '1');
  }, [uid]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached && alive) {
          const c = JSON.parse(cached);
          setSettings(c.settings || DEFAULT_SETTINGS);
          setMeals(c.meals || []);
          setWorkouts(c.workouts || []);
          setCircle(c.circle || null);
          setReady(true);
        }
      } catch (e) {}
      try { await migrateOldData(); } catch (e) {}
      await refresh();
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [cacheKey, migrateOldData, refresh]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(cacheKey, JSON.stringify({ settings, meals, workouts, circle })).catch(() => {});
  }, [ready, cacheKey, settings, meals, workouts, circle]);

  const api = useMemo(() => ({
    user: session.user,
    settings, meals, workouts, circle, ready, syncError, refresh,

    // meal: { meal, name, cost, protein, kcal, photo (local uri or null), shared }
    addMeal: async (meal) => {
      let photo_path = null;
      if (meal.photo) photo_path = await uploadPhoto(uid, meal.photo);
      const { data, error } = await supabase.from('meals').insert({
        date: dayKey(), meal: meal.meal, name: meal.name, cost: meal.cost || 0,
        protein: meal.protein || 0, kcal: meal.kcal || 0, photo_path, shared: !!(meal.shared && photo_path),
      }).select().single();
      if (error) throw error;
      setMeals((ms) => [...ms, toMeal(data)]);
    },
    removeMeal: async (id) => {
      const m = meals.find((x) => x.id === id);
      const { error } = await supabase.from('meals').delete().eq('id', id);
      if (error) throw error;
      setMeals((ms) => ms.filter((x) => x.id !== id));
      if (m?.photoPath) deletePhoto(m.photoPath).catch(() => {});
    },
    addWorkout: async (w) => {
      const { data, error } = await supabase.from('workouts').insert({
        date: dayKey(), type: w.type, minutes: w.minutes || 0, note: w.note || '',
      }).select().single();
      if (error) throw error;
      setWorkouts((ws) => [...ws, toWorkout(data)]);
    },
    removeWorkout: async (id) => {
      const { error } = await supabase.from('workouts').delete().eq('id', id);
      if (error) throw error;
      setWorkouts((ws) => ws.filter((x) => x.id !== id));
    },
    updateSettings: async (s) => {
      const { data, error } = await supabase.from('profiles').update({
        name: s.name, college: s.college, protein_goal: s.proteinGoal, kcal_goal: s.kcalGoal,
        weekly_budget: s.weeklyBudget,
      }).eq('id', uid).select().single();
      if (error) throw error;
      setSettings(toSettings(data));
    },
    createCircle: async (name) => {
      const { data, error } = await supabase.rpc('create_circle', { p_name: name });
      if (error) throw error;
      setCircle({ id: data.id, name: data.name, code: data.code });
    },
    joinCircle: async (code) => {
      const { data, error } = await supabase.rpc('join_circle', { p_code: code });
      if (error) throw error;
      setCircle({ id: data.id, name: data.name, code: data.code });
    },
    leaveCircle: async () => {
      if (!circle) return;
      const { error } = await supabase.from('circle_members').delete().eq('circle_id', circle.id).eq('user_id', uid);
      if (error) throw error;
      setCircle(null);
    },
    signOut: () => supabase.auth.signOut(),

    // Removes the photos, then the account and everything linked to it.
    deleteAccount: async () => {
      const { data: files } = await supabase.storage.from('plates').list(uid, { limit: 1000 });
      if (files && files.length) {
        await supabase.storage.from('plates').remove(files.map((f) => `${uid}/${f.name}`));
      }
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;
      await AsyncStorage.multiRemove([cacheKey, `plate-migrated-${uid}`, OLD_LOCAL_KEY]).catch(() => {});
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    },
  }), [session, uid, cacheKey, settings, meals, workouts, circle, ready, syncError, refresh]);

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
