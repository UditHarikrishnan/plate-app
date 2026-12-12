import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors } from '../theme';
import { Card, Title, Muted, Field, Button } from '../components/ui';
import { dayKey, streakFrom, bestStreak } from '../utils';

export default function YouScreen({ nav }) {
  const insets = useSafeAreaInsets();
  const { meals, settings, updateSettings, signOut, deleteAccount, user } = useStore();
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(settings);

  const streak = streakFrom(meals);
  const best = Math.max(bestStreak(meals), streak);
  const logged = new Set(meals.map((m) => m.date));
  const today = dayKey();

  // Calendar for this month, weeks starting on Monday.
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const blanks = (first.getDay() + 6) % 7;
  const cells = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const monthName = now.toLocaleDateString('en-IE', { month: 'long' });

  const save = async () => {
    setSaving(true);
    try {
      await updateSettings({
        name: String(draft.name).trim() || 'You',
        college: String(draft.college).trim() || 'My college',
        proteinGoal: parseInt(draft.proteinGoal, 10) || 120,
        kcalGoal: parseInt(draft.kcalGoal, 10) || 2000,
        weeklyBudget: parseFloat(draft.weeklyBudget) || 60,
      });
      setEditing(false);
    } catch (e) {
      Alert.alert('Could not save', 'Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account, plates, photos, workouts and reactions. You will leave your circle. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAccount();
            } catch (e) {
              setDeleting(false);
              Alert.alert('Could not delete your account', 'Check your connection and try again.');
            }
          },
        },
      ]
    );

  const confirmSignOut = () =>
    Alert.alert('Sign out of Plate?', 'Your plates stay saved in your account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => nav.go('today')} style={styles.back} accessibilityLabel="Back to Today">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={{ fontWeight: '600' }}>Today</Text>
        </Pressable>

        <View style={styles.head}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(settings.name || 'Y')[0].toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Title size={28}>{settings.name}</Title>
            <Muted>{settings.college}</Muted>
          </View>
        </View>

        <View style={styles.stats}>
          <Card style={styles.stat}><Text style={[styles.statNum, { color: colors.red }]}>{streak}</Text><Muted style={styles.statLabel}>Day streak</Muted></Card>
          <Card style={styles.stat}><Text style={styles.statNum}>{best}</Text><Muted style={styles.statLabel}>Best streak</Muted></Card>
          <Card style={styles.stat}><Text style={styles.statNum}>{meals.length}</Text><Muted style={styles.statLabel}>Plates logged</Muted></Card>
        </View>

        <Card style={{ marginTop: 14 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.h2}>{monthName}</Text>
            <Muted style={{ fontSize: 12 }}>Red = plate logged</Muted>
          </View>
          <View style={styles.grid}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={'h' + i} style={styles.dayHead}>{d}</Text>)}
            {cells.map((n, i) => {
              if (!n) return <View key={'b' + i} style={styles.cell} />;
              const key = dayKey(new Date(now.getFullYear(), now.getMonth(), n));
              const on = logged.has(key);
              const isToday = key === today;
              return (
                <View key={key} style={[styles.cell, styles.cellBox, on && { backgroundColor: colors.red }, !on && isToday && styles.cellToday]}>
                  <Text style={[styles.cellText, on && { color: '#fff' }]}>{n}</Text>
                </View>
              );
            })}
          </View>
        </Card>

        {editing ? (
          <Card style={{ marginTop: 14 }}>
            <Text style={styles.h2}>Your details and goals</Text>
            <Field label="Name" value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} style={{ marginTop: 12 }} />
            <Field label="College" value={draft.college} onChangeText={(v) => setDraft({ ...draft, college: v })} style={{ marginTop: 10 }} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              <Field label="Protein g/day" keyboardType="number-pad" value={String(draft.proteinGoal)} onChangeText={(v) => setDraft({ ...draft, proteinGoal: v })} style={{ flex: 1 }} />
              <Field label="Calories/day" keyboardType="number-pad" value={String(draft.kcalGoal)} onChangeText={(v) => setDraft({ ...draft, kcalGoal: v })} style={{ flex: 1 }} />
            </View>
            <Field label="Weekly food budget €" keyboardType="decimal-pad" value={String(draft.weeklyBudget)} onChangeText={(v) => setDraft({ ...draft, weeklyBudget: v })} style={{ marginTop: 10 }} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button label="Cancel" kind="light" onPress={() => { setDraft(settings); setEditing(false); }} style={{ flex: 1 }} />
              <Button label={saving ? 'Saving…' : 'Save'} kind="red" disabled={saving} onPress={save} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : (
          <Card style={{ marginTop: 14, paddingVertical: 4 }}>
            {[
              ['Daily protein goal', `${settings.proteinGoal} g`],
              ['Daily calories', `${settings.kcalGoal}`],
              ['Weekly food budget', `€${settings.weeklyBudget}`],
            ].map(([k, v], i) => (
              <View key={k} style={[styles.setRow, i < 2 && { borderBottomWidth: 1, borderColor: colors.line }]}>
                <Text style={{ fontSize: 15 }}>{k}</Text>
                <Text style={{ fontSize: 15, fontWeight: '700' }}>{v}</Text>
              </View>
            ))}
            <Button label="Edit goals" kind="light" onPress={() => { setDraft(settings); setEditing(true); }} style={{ marginVertical: 10 }} />
          </Card>
        )}

        <Muted style={{ textAlign: 'center', marginTop: 20, fontSize: 13 }}>Signed in as {user.email}</Muted>
        <Button label="Sign out" kind="light" onPress={confirmSignOut} style={{ marginTop: 10 }} />
        <Pressable onPress={confirmDelete} disabled={deleting} style={{ alignSelf: 'center', padding: 14, marginTop: 6 }} accessibilityRole="button">
          <Text style={{ color: colors.red, fontWeight: '600' }}>{deleting ? 'Deleting…' : 'Delete account'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '800' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 20 },
  stat: { flex: 1, padding: 12 },
  statNum: { fontSize: 26, fontWeight: '800', color: colors.ink },
  statLabel: { fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  h2: { fontSize: 17, fontWeight: '700', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  dayHead: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  cell: { width: `${100 / 7}%`, height: 36, padding: 2.5 },
  cellBox: { borderRadius: 10, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: colors.card },
  cellToday: { borderColor: colors.red, borderStyle: 'dashed' },
  cellText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  setRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
});
