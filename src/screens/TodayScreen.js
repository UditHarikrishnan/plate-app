import React from 'react';
import { ScrollView, View, Text, Pressable, Image, StyleSheet, Alert, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors, radius } from '../theme';
import { Card, Title, Muted, Bar } from '../components/ui';
import { dayKey, addDays, weekStart, euro, streakFrom, bestStreak } from '../utils';

const MEALS = ['Breakfast', 'Lunch', 'Dinner'];
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function TodayScreen({ nav }) {
  const insets = useSafeAreaInsets();
  const { meals, workouts, settings, removeMeal, syncError, refresh } = useStore();
  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = async () => { setRefreshing(true); await refresh(); setRefreshing(false); };
  const today = dayKey();
  const todays = meals.filter((m) => m.date === today);
  const monday = weekStart(today);
  const weekMeals = meals.filter((m) => m.date >= monday && m.date <= today);

  const protein = todays.reduce((a, m) => a + (Number(m.protein) || 0), 0);
  const kcal = todays.reduce((a, m) => a + (Number(m.kcal) || 0), 0);
  const spent = weekMeals.reduce((a, m) => a + (Number(m.cost) || 0), 0);
  const streak = streakFrom(meals);
  const best = Math.max(bestStreak(meals), streak);
  const logged = new Set(meals.map((m) => m.date));
  const workoutToday = workouts.filter((w) => w.date === today);
  const dateLabel = new Date().toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' });

  const confirmRemove = (m) =>
    Alert.alert('Remove this plate?', m.name, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeMeal(m.id).catch(() => Alert.alert('Could not remove it', 'Check your connection and try again.')) },
    ]);

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 130 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {!!syncError && <Text style={styles.sync}>{syncError}</Text>}
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>Plate<Text style={{ color: colors.red }}>.</Text></Text>
          <Muted>{dateLabel}</Muted>
          <Title style={{ marginTop: 2 }}>Today</Title>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={styles.streakChip}>
            <Ionicons name="flame" size={16} color={colors.red} />
            <Text style={styles.streakNum}>{streak}</Text>
          </View>
          <Pressable onPress={() => nav.go('you')} accessibilityLabel="Your profile" style={styles.avatar}>
            <Text style={{ fontWeight: '800' }}>{(settings.name || 'Y')[0].toUpperCase()}</Text>
          </Pressable>
        </View>
      </View>

      <Card dark style={{ marginTop: 16 }}>
        <View style={styles.rowBetween}>
          <Text style={styles.streakTitle}>{streak}-day streak</Text>
          <Muted dark>Best: {best}</Muted>
        </View>
        <Muted dark style={{ marginTop: 4 }}>
          {logged.has(today) ? 'Nice. Today counts.' : 'Snap one plate to keep it going.'}
        </Muted>
        <View style={styles.weekRow}>
          {DAY_LETTERS.map((l, i) => {
            const k = addDays(monday, i);
            const done = logged.has(k);
            const isToday = k === today;
            return (
              <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                <View style={[styles.dot, done && { backgroundColor: colors.red }, !done && isToday && styles.dotToday]} />
                <Text style={styles.dotLabel}>{l}</Text>
              </View>
            );
          })}
        </View>
      </Card>

      <View style={[styles.rowBetween, { marginTop: 22 }]}>
        <Text style={styles.h2}>Your plates</Text>
        <Muted>{todays.length} logged</Muted>
      </View>
      <View style={styles.plates}>
        {MEALS.map((name) => {
          const m = todays.find((x) => x.meal === name);
          return (
            <View key={name} style={{ flex: 1 }}>
              {m ? (
                <Pressable onLongPress={() => confirmRemove(m)} accessibilityHint="Long press to remove">
                  {m.photo ? (
                    <Image source={{ uri: m.photo }} style={styles.tile} />
                  ) : (
                    <View style={[styles.tile, styles.tileEmptyPhoto]}><Ionicons name="restaurant" size={28} color={colors.muted} /></View>
                  )}
                </Pressable>
              ) : (
                <Pressable onPress={() => nav.openSnap(name)} accessibilityLabel={`Snap ${name}`} style={[styles.tile, styles.tileAdd]}>
                  <Ionicons name="add" size={28} color={colors.muted} />
                </Pressable>
              )}
              <Text style={styles.tileTitle}>{name}</Text>
              <Muted style={{ fontSize: 12 }} numberOfLines={1}>{m ? `${m.name} · ${euro(m.cost)}` : 'Not yet'}</Muted>
            </View>
          );
        })}
      </View>
      {todays.filter((m) => !MEALS.includes(m.meal)).map((m) => (
        <Pressable key={m.id} onLongPress={() => confirmRemove(m)} style={styles.snackRow}>
          <Text style={{ fontWeight: '600' }}>{m.meal}: {m.name}</Text>
          <Muted>{euro(m.cost)}</Muted>
        </Pressable>
      ))}

      <Card style={{ marginTop: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="lock-closed-outline" size={13} color={colors.muted} />
          <Muted style={{ fontSize: 12 }}>Only you see these numbers · {kcal} kcal today</Muted>
        </View>
        <View style={[styles.rowBetween, { marginTop: 10 }]}>
          <Text style={styles.statLabel}>Protein</Text>
          <Text style={styles.statVal}>{Math.round(protein)} / {settings.proteinGoal} g</Text>
        </View>
        <Bar value={protein} goal={settings.proteinGoal} />
        <View style={[styles.rowBetween, { marginTop: 12 }]}>
          <Text style={styles.statLabel}>Food budget this week</Text>
          <Text style={styles.statVal}>{euro(spent)} of {euro(settings.weeklyBudget)}</Text>
        </View>
        <Bar value={spent} goal={settings.weeklyBudget} color={spent > settings.weeklyBudget ? colors.red : colors.ink} />
      </Card>

      <Pressable onPress={() => nav.go('progress')} style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}>
        <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={styles.iconBox}><Ionicons name="barbell-outline" size={20} color={colors.ink} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', fontSize: 15 }}>
              {workoutToday.length ? `${workoutToday[0].type} done` : 'No workout yet today'}
            </Text>
            <Muted style={{ fontSize: 13 }}>
              {workoutToday.length ? `${workoutToday[0].minutes} min` : 'Tap to log one'}
            </Muted>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Card>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sync: { backgroundColor: colors.redSoft, color: colors.ink, padding: 10, borderRadius: 12, marginBottom: 10, fontSize: 13 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  logo: { fontSize: 20, fontWeight: '900', letterSpacing: -0.5, marginBottom: 6, color: colors.ink },
  streakChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.card, height: 44,
    paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.line,
  },
  streakNum: { fontWeight: '800', fontSize: 16 },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderColor: colors.line,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  streakTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  weekRow: { flexDirection: 'row', gap: 6, marginTop: 14 },
  dot: { height: 28, alignSelf: 'stretch', borderRadius: 10, backgroundColor: '#2a2a2e' },
  dotToday: { backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed', borderColor: colors.red },
  dotLabel: { color: '#a1a1a7', fontSize: 12, marginTop: 4 },
  h2: { fontSize: 18, fontWeight: '700', color: colors.ink },
  plates: { flexDirection: 'row', gap: 10, marginTop: 10 },
  tile: { height: 104, borderRadius: radius.md, width: '100%' },
  tileAdd: { borderWidth: 2, borderStyle: 'dashed', borderColor: '#c9c9ce', alignItems: 'center', justifyContent: 'center' },
  tileEmptyPhoto: { backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontWeight: '600', fontSize: 13, marginTop: 6 },
  snackRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line, marginTop: 6 },
  statLabel: { fontWeight: '700', fontSize: 15 },
  statVal: { fontSize: 15 },
  iconBox: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.redSoft, alignItems: 'center', justifyContent: 'center' },
});
