import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors } from '../theme';
import { Card, Title, Muted, Chip, Button, Field } from '../components/ui';
import { dayKey, addDays, weekStart, parseKey } from '../utils';

const TYPES = ['Push', 'Pull', 'Legs', 'Full body', 'Run', 'Sport', 'Other'];

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { workouts, addWorkout, removeWorkout } = useStore();
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState('Push');
  const [minutes, setMinutes] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const today = dayKey();
  const monday = weekStart(today);
  const thisWeek = workouts.filter((w) => w.date >= monday).sort((a, b) => b.at - a.at);
  const weekMins = thisWeek.reduce((a, w) => a + (Number(w.minutes) || 0), 0);

  // Workouts per week for the last 8 weeks.
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(monday, -7 * (7 - i));
    const end = addDays(start, 6);
    return { start, count: workouts.filter((w) => w.date >= start && w.date <= end).length };
  });
  const maxCount = Math.max(4, ...weeks.map((w) => w.count));
  const total = workouts.length;

  const save = async () => {
    setSaving(true);
    try {
      await addWorkout({ type, minutes: parseInt(minutes, 10) || 0, note: note.trim() });
      setAdding(false);
      setMinutes('');
      setNote('');
    } catch (e) {
      Alert.alert('Could not save it', 'Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = (w) =>
    Alert.alert('Remove this workout?', `${w.type} · ${w.minutes} min`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeWorkout(w.id).catch(() => Alert.alert('Could not remove it', 'Check your connection and try again.')) },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
        <Title>Progress</Title>
        <Muted style={{ marginTop: 4 }}>Your training. Only you see this.</Muted>

        <View style={styles.stats}>
          <Card style={styles.stat}><Text style={styles.statNum}>{thisWeek.length}</Text><Muted style={styles.statLabel}>Workouts this week</Muted></Card>
          <Card style={styles.stat}><Text style={styles.statNum}>{weekMins}</Text><Muted style={styles.statLabel}>Active minutes</Muted></Card>
          <Card style={styles.stat}><Text style={styles.statNum}>{total}</Text><Muted style={styles.statLabel}>All time</Muted></Card>
        </View>

        <Card style={{ marginTop: 14 }}>
          <Text style={styles.h2}>Last 8 weeks</Text>
          <View style={styles.chart} accessibilityLabel={`Workouts per week: ${weeks.map((w) => w.count).join(', ')}`}>
            {weeks.map((w, i) => (
              <View key={w.start} style={styles.barCol}>
                <Text style={styles.barNum}>{w.count || ''}</Text>
                <View style={[styles.bar, { height: `${(w.count / maxCount) * 100}%`, backgroundColor: i === 7 ? colors.red : colors.ink }]} />
                <Text style={styles.barLabel}>{parseKey(w.start).getDate()}/{parseKey(w.start).getMonth() + 1}</Text>
              </View>
            ))}
          </View>
        </Card>

        {adding ? (
          <Card style={{ marginTop: 14 }}>
            <Text style={styles.h2}>Log a workout</Text>
            <View style={styles.chips}>
              {TYPES.map((t) => <Chip key={t} label={t} active={type === t} onPress={() => setType(t)} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Field label="Minutes" keyboardType="number-pad" placeholder="45" value={minutes} onChangeText={setMinutes} style={{ width: 110 }} />
              <Field label="Note (optional)" placeholder="Bench 70 kg x 5" value={note} onChangeText={setNote} style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button label="Cancel" kind="light" onPress={() => setAdding(false)} style={{ flex: 1 }} />
              <Button label={saving ? 'Saving…' : 'Save'} kind="red" disabled={saving} onPress={save} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : (
          <Button label="Log workout" onPress={() => setAdding(true)} style={{ marginTop: 14 }} />
        )}

        <Card style={{ marginTop: 14, paddingVertical: 4 }}>
          <Text style={[styles.h2, { marginTop: 10 }]}>This week</Text>
          {thisWeek.length === 0 && <Muted style={{ paddingVertical: 12 }}>No workouts yet this week.</Muted>}
          {thisWeek.map((w) => (
            <Pressable key={w.id} onLongPress={() => confirmRemove(w)} style={styles.row}>
              <View style={styles.icon}><Ionicons name={w.type === 'Run' ? 'walk-outline' : 'barbell-outline'} size={18} color="#fff" /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 15 }}>{w.type}</Text>
                <Muted style={{ fontSize: 13 }}>
                  {w.date === today ? 'Today' : parseKey(w.date).toLocaleDateString('en-IE', { weekday: 'short' })} · {w.minutes} min{w.note ? ` · ${w.note}` : ''}
                </Muted>
              </View>
            </Pressable>
          ))}
        </Card>
        <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 10 }}>Apple Health sync for steps and runs comes later.</Muted>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 10, marginTop: 18 },
  stat: { flex: 1, padding: 12 },
  statNum: { fontSize: 24, fontWeight: '800', color: colors.ink },
  statLabel: { fontSize: 12 },
  h2: { fontSize: 17, fontWeight: '700', color: colors.ink },
  chart: { flexDirection: 'row', height: 130, alignItems: 'flex-end', gap: 8, marginTop: 12 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '100%', minHeight: 2, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barNum: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  barLabel: { fontSize: 10, color: colors.muted, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: 1, borderColor: colors.line },
  icon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
