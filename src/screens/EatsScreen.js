import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors } from '../theme';
import { Card, Title, Muted, Chip, Button } from '../components/ui';
import { RECIPES, pickOfTheDay } from '../data/recipes';
import { euro } from '../utils';

const FILTERS = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'cheap', label: 'Under €1.50', test: (r) => r.cost < 1.5 },
  { key: 'protein', label: '30 g+ protein', test: (r) => r.protein >= 30 },
  { key: 'quick', label: '15 min', test: (r) => r.mins <= 15 },
  { key: 'prep', label: 'Meal prep', test: (r) => r.tags.includes('prep') },
];

function mealNow() {
  const h = new Date().getHours();
  return h < 11 ? 'Breakfast' : h < 16 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snack';
}

export default function EatsScreen() {
  const insets = useSafeAreaInsets();
  const { addMeal } = useStore();
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);
  const [done, setDone] = useState(null);
  const pick = pickOfTheDay();
  const list = RECIPES.filter(FILTERS.find((f) => f.key === filter).test).sort((a, b) => a.cost - b.cost);

  const logIt = async (r) => {
    setDone(r.id);
    try {
      await addMeal({ meal: mealNow(), name: r.name, cost: r.cost, protein: r.protein, kcal: r.kcal, photo: null, shared: false });
    } catch (e) {
      setDone(null);
      Alert.alert('Could not log it', 'Check your connection and try again.');
    }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 130 }}>
      <Title>Cheap eats</Title>
      <Muted style={{ marginTop: 4 }}>High-protein meals on a student budget</Muted>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 8 }}>
        {FILTERS.map((f) => <Chip key={f.key} label={f.label} active={filter === f.key} onPress={() => setFilter(f.key)} />)}
      </ScrollView>

      <Card dark style={{ marginTop: 16, padding: 0, overflow: 'hidden' }}>
        <View style={styles.hero}>
          <Ionicons name="restaurant" size={48} color="rgba(0,0,0,0.25)" />
          <View style={styles.badge}><Text style={styles.badgeText}>Pick of the day</Text></View>
        </View>
        <View style={{ padding: 16 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.heroTitle}>{pick.name}</Text>
            <Text style={styles.heroTitle}>{euro(pick.cost)}</Text>
          </View>
          <Muted dark style={{ marginTop: 2 }}>{pick.protein} g protein · {pick.mins} min · serves {pick.serves}</Muted>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <View style={styles.darkChip}><Text style={styles.darkChipText}>{pick.perEuro} g protein per €1</Text></View>
          </View>
          <Button label={done === pick.id ? 'Logged to today' : 'I made this'} kind="red" disabled={done === pick.id} onPress={() => logIt(pick)} style={{ marginTop: 14 }} />
        </View>
      </Card>

      <Card style={{ marginTop: 14, paddingVertical: 4 }}>
        {list.map((r, i) => (
          <View key={r.id} style={[styles.item, i === list.length - 1 && { borderBottomWidth: 0 }]}>
            <Pressable onPress={() => setOpen(open === r.id ? null : r.id)} style={styles.itemHead} accessibilityRole="button">
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{r.name}</Text>
                <Muted style={{ fontSize: 13 }}>{r.mins} min · serves {r.serves}</Muted>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.itemName}>{euro(r.cost)}</Text>
                <Muted style={{ fontSize: 13 }}>{r.protein} g protein</Muted>
              </View>
            </Pressable>
            {open === r.id && (
              <View style={{ paddingBottom: 12 }}>
                {r.ingredients.map((ing) => <Text key={ing} style={styles.ing}>• {ing}</Text>)}
                <Button label={done === r.id ? 'Logged to today' : 'I made this'} disabled={done === r.id} onPress={() => logIt(r)} style={{ marginTop: 10, minHeight: 44 }} />
              </View>
            )}
          </View>
        ))}
        {list.length === 0 && <Muted style={{ padding: 12 }}>Nothing matches that filter yet.</Muted>}
      </Card>
      <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 10 }}>Prices are rough per-serving estimates from Irish supermarkets.</Muted>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  hero: { height: 130, backgroundColor: '#e9c79a', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', left: 12, top: 12, backgroundColor: colors.red, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  darkChip: { backgroundColor: '#2a2a2e', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  darkChipText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  item: { borderBottomWidth: 1, borderColor: colors.line },
  itemHead: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 12 },
  itemName: { fontWeight: '700', fontSize: 15, color: colors.ink },
  ing: { fontSize: 14, color: colors.ink, marginTop: 3 },
});
