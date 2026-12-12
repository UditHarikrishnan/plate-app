import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';

import { StoreProvider, useStore } from './src/store';
import { supabase } from './src/lib/supabase';
import AuthScreen from './src/screens/AuthScreen';
import { colors } from './src/theme';
import TodayScreen from './src/screens/TodayScreen';
import CircleScreen from './src/screens/CircleScreen';
import SnapScreen from './src/screens/SnapScreen';
import EatsScreen from './src/screens/EatsScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import YouScreen from './src/screens/YouScreen';

const TABS = [
  { key: 'today', label: 'Today', icon: 'home-outline', iconOn: 'home' },
  { key: 'circle', label: 'Circle', icon: 'people-outline', iconOn: 'people' },
  { key: 'snap', label: '', icon: 'camera', iconOn: 'camera' },
  { key: 'eats', label: 'Eats', icon: 'restaurant-outline', iconOn: 'restaurant' },
  { key: 'progress', label: 'Progress', icon: 'pulse-outline', iconOn: 'pulse' },
];

function Shell() {
  const { ready } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('today');
  const [snapOpen, setSnapOpen] = useState(false);
  const [snapMeal, setSnapMeal] = useState(null);

  const openSnap = (meal) => {
    setSnapMeal(meal || null);
    setSnapOpen(true);
  };

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  if (snapOpen) {
    return <SnapScreen initialMeal={snapMeal} onClose={() => setSnapOpen(false)} onSaved={() => { setSnapOpen(false); setTab('today'); }} />;
  }

  const nav = { go: setTab, openSnap };
  const screens = {
    today: <TodayScreen nav={nav} />,
    circle: <CircleScreen nav={nav} />,
    eats: <EatsScreen nav={nav} />,
    progress: <ProgressScreen nav={nav} />,
    you: <YouScreen nav={nav} />,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="dark" />
      {screens[tab]}

      <View style={[styles.tabWrap, { bottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
        <BlurView intensity={60} tint="light" style={styles.tabBar}>
          {TABS.map((t) => {
            if (t.key === 'snap') {
              return (
                <Pressable key={t.key} onPress={() => openSnap()} accessibilityLabel="Snap a plate" style={styles.tab}>
                  <View style={styles.snapBtn}>
                    <Ionicons name="camera" size={24} color="#fff" />
                  </View>
                </Pressable>
              );
            }
            const on = tab === t.key;
            return (
              <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
                <Ionicons name={on ? t.iconOn : t.icon} size={22} color={on ? colors.ink : colors.faint} />
                <Text style={[styles.tabLabel, { color: on ? colors.ink : colors.faint }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

export default function App() {
  // undefined = still checking, null = signed out
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {session === undefined ? (
        <View style={{ flex: 1, backgroundColor: colors.bg }} />
      ) : session ? (
        <StoreProvider key={session.user.id} session={session}>
          <Shell />
        </StoreProvider>
      ) : (
        <AuthScreen />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  tabWrap: { position: 'absolute', left: 16, right: 16 },
  tabBar: {
    height: 68, borderRadius: 34, overflow: 'hidden', flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: '#fff',
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  tabLabel: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  snapBtn: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.red, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
  },
});
