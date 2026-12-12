import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { newId, dayKey } from './utils';

// Everything the app remembers lives here and is saved on the phone.
// Later this is where Supabase sync plugs in.
const KEY = 'plate-data-v1';

const DEFAULT = {
  settings: { name: 'You', proteinGoal: 120, kcalGoal: 2000, weeklyBudget: 60, college: 'DCU' },
  meals: [], // { id, date, meal, name, cost, protein, kcal, photo, shared, at }
  workouts: [], // { id, date, type, minutes, note, at }
};

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [data, setData] = useState(DEFAULT);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const saved = JSON.parse(raw);
          setData({
            settings: { ...DEFAULT.settings, ...saved.settings },
            meals: saved.meals || [],
            workouts: saved.workouts || [],
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
  }, [data]);

  const api = useMemo(
    () => ({
      ...data,
      ready,
      addMeal: (meal) =>
        setData((d) => ({
          ...d,
          meals: [...d.meals, { id: newId(), date: dayKey(), at: Date.now(), shared: true, ...meal }],
        })),
      removeMeal: (id) => setData((d) => ({ ...d, meals: d.meals.filter((m) => m.id !== id) })),
      addWorkout: (w) =>
        setData((d) => ({
          ...d,
          workouts: [...d.workouts, { id: newId(), date: dayKey(), at: Date.now(), ...w }],
        })),
      removeWorkout: (id) => setData((d) => ({ ...d, workouts: d.workouts.filter((w) => w.id !== id) })),
      updateSettings: (patch) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
    }),
    [data, ready]
  );

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
