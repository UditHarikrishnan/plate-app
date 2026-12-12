import React, { useState } from 'react';
import { ScrollView, View, Text, Image, StyleSheet, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors, radius } from '../theme';
import { Card, Title, Muted } from '../components/ui';
import { euro, timeAgo, streakFrom } from '../utils';

// Demo friends until accounts and real circles are added (Supabase step).
const DEMO = [
  { id: 'd1', who: 'Aoife', initials: 'AO', tint: '#ffd9c7', ink: '#9a3412', meal: 'Lunch', name: 'Homemade poke bowl', cost: 2.8, streak: 31, mins: 12, color: '#efd6b1' },
  { id: 'd2', who: 'Jack', initials: 'JK', tint: '#d4e4ff', ink: '#1e40af', meal: 'Breakfast', name: 'Protein oats', cost: 0.9, streak: 8, mins: 190, color: '#e9dfcf' },
  { id: 'd3', who: 'Priya', initials: 'PR', tint: '#dcf2d0', ink: '#3f6212', meal: 'Dinner', name: 'Lentil curry for the week', cost: 0.7, streak: 14, mins: 1300, color: '#e8c48a' },
];

const REACTIONS = ['Looks good', 'Recipe?', 'Making this'];

function Post({ p }) {
  const [picked, setPicked] = useState(null);
  return (
    <Card style={{ marginTop: 14, padding: 12 }}>
      <View style={styles.postHead}>
        <View style={[styles.av, { backgroundColor: p.tint }]}><Text style={{ color: p.ink, fontWeight: '700' }}>{p.initials}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', fontSize: 15 }}>{p.who}</Text>
          <Muted style={{ fontSize: 12 }}>{p.meal} · {p.when}</Muted>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="flame" size={15} color={colors.red} />
          <Text style={{ fontWeight: '700' }}>{p.streak}</Text>
        </View>
      </View>
      <View>
        {p.photo ? <Image source={{ uri: p.photo }} style={styles.photo} /> : (
          <View style={[styles.photo, { backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }]}>
            <Ionicons name="restaurant" size={44} color="rgba(0,0,0,0.25)" />
          </View>
        )}
        <View style={styles.priceTag}><Text style={styles.priceText}>{euro(p.cost)}</Text></View>
      </View>
      <Text style={{ fontSize: 15, marginTop: 10, marginHorizontal: 4 }}>{p.name}</Text>
      <View style={styles.reactRow}>
        {REACTIONS.map((r) => (
          <Pressable key={r} onPress={() => setPicked(picked === r ? null : r)} style={[styles.react, picked === r && styles.reactOn]}>
            <Text style={[styles.reactText, picked === r && { color: '#fff' }]}>{r}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

export default function CircleScreen() {
  const insets = useSafeAreaInsets();
  const { meals, settings } = useStore();
  const myStreak = streakFrom(meals);
  const mine = meals
    .filter((m) => m.shared && m.photo)
    .slice(-5)
    .reverse()
    .map((m) => ({
      id: m.id, who: 'You', initials: (settings.name || 'Y')[0].toUpperCase(), tint: colors.ink, ink: '#fff',
      meal: m.meal, name: m.name, cost: m.cost, streak: myStreak, photo: m.photo, when: timeAgo(m.at),
    }));
  const demo = DEMO.map((d) => ({ ...d, when: timeAgo(Date.now() - d.mins * 60000) }));
  const posts = [...mine, ...demo];

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 130 }}>
      <Title>Circle</Title>
      <Muted style={{ marginTop: 2 }}>{settings.college} circle · photos and streaks, never numbers</Muted>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 14 }}>
        {[{ initials: (settings.name || 'Y')[0].toUpperCase(), who: 'You', tint: colors.ink, ink: '#fff' }, ...DEMO].map((f) => (
          <View key={f.who} style={{ alignItems: 'center' }}>
            <View style={styles.ring}><View style={[styles.avBig, { backgroundColor: f.tint }]}><Text style={{ color: f.ink, fontWeight: '700' }}>{f.initials}</Text></View></View>
            <Text style={{ fontSize: 12, marginTop: 4, fontWeight: '500' }}>{f.who}</Text>
          </View>
        ))}
        <View style={{ alignItems: 'center' }}>
          <View style={[styles.ring, { borderColor: colors.line }]}><View style={[styles.avBig, { backgroundColor: colors.card }]}><Ionicons name="add" size={22} color={colors.ink} /></View></View>
          <Text style={{ fontSize: 12, marginTop: 4, color: colors.muted }}>Invite</Text>
        </View>
      </ScrollView>

      {posts.map((p) => <Post key={p.id} p={p} />)}
      <Muted style={{ textAlign: 'center', marginTop: 16, fontSize: 12 }}>Aoife, Jack and Priya are demo friends. Real circles come with accounts.</Muted>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  postHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, marginBottom: 10 },
  av: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 60, height: 60, borderRadius: 30, borderWidth: 2.5, borderColor: colors.red, padding: 3 },
  avBig: { flex: 1, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: 240, borderRadius: radius.md },
  priceTag: { position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  priceText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  reactRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  react: { minHeight: 38, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  reactOn: { backgroundColor: colors.red, borderColor: colors.red },
  reactText: { fontWeight: '600', fontSize: 14, color: colors.ink },
});
