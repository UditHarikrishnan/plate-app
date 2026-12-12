import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, Animated, Image, ScrollView, KeyboardAvoidingView, Platform, Switch, Easing,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store';
import { friendlyError, scanPlate, AI_SCAN_ENABLED } from '../lib/supabase';
import { colors } from '../theme';
import { Button, Chip, Field, Title, Muted } from '../components/ui';

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const FRAME = 290;

function guessMeal() {
  const h = new Date().getHours();
  if (h < 11) return 'Breakfast';
  if (h < 16) return 'Lunch';
  if (h < 21) return 'Dinner';
  return 'Snack';
}

export default function SnapScreen({ initialMeal, onClose, onSaved }) {
  const insets = useSafeAreaInsets();
  const { addMeal, meals } = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const cam = useRef(null);
  const scan = useRef(new Animated.Value(0)).current;
  const [photo, setPhoto] = useState(null);
  const [manual, setManual] = useState(false);
  const [meal, setMeal] = useState(initialMeal || guessMeal());
  const [form, setForm] = useState({ name: '', cost: '', protein: '', kcal: '' });
  const [shared, setShared] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [ai, setAi] = useState({ status: 'idle' });

  // The glowing scan line moves up and down over the plate.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scan, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(scan, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scan]);

  // If you've eaten this before, fill in the numbers you used last time.
  const onName = (name) => {
    const prev = [...meals].reverse().find((m) => m.name.toLowerCase() === name.trim().toLowerCase());
    setForm((f) =>
      prev ? { name, cost: String(prev.cost), protein: String(prev.protein), kcal: String(prev.kcal) } : { ...f, name }
    );
  };

  const takePhoto = async () => {
    try {
      const pic = await cam.current?.takePictureAsync({ quality: 0.35, base64: AI_SCAN_ENABLED });
      if (!pic?.uri) return;
      setPhoto(pic.uri);
      if (AI_SCAN_ENABLED && pic.base64) runScan(pic.base64);
    } catch (e) {
      setError('Could not take the photo. Try again.');
    }
  };

  // Ask the AI what's on the plate, then fill in the form.
  // Anything you've already typed is kept.
  const runScan = async (base64) => {
    setAi({ status: 'scanning' });
    try {
      const r = await scanPlate(base64);
      if (!r.is_food) {
        setAi({ status: 'failed', note: "That doesn't look like food. Retake it or fill it in yourself." });
        return;
      }
      const prev = [...meals].reverse().find((m) => m.name.toLowerCase() === r.name.toLowerCase());
      setForm((f) => ({
        name: f.name || r.name,
        cost: f.cost || (prev ? String(prev.cost) : ''),
        protein: f.protein || String(r.protein),
        kcal: f.kcal || String(r.kcal),
      }));
      setAi({ status: 'done', items: r.items, carbs: r.carbs, fat: r.fat, confidence: r.confidence });
    } catch (e) {
      setAi({ status: 'failed', note: `${e.message} Fill it in yourself for now.` });
    }
  };

  const save = async () => {
    if (!form.name.trim()) return setError('Add a name for the meal.');
    setError('');
    setSaving(true);
    try {
      await addMeal({
        meal,
        name: form.name.trim(),
        cost: parseFloat(form.cost) || 0,
        protein: parseFloat(form.protein) || 0,
        kcal: parseFloat(form.kcal) || 0,
        photo,
        shared: shared && !!photo,
      });
      onSaved();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  const previewY = scan.interpolate({ inputRange: [0, 1], outputRange: [10, 205] });

  // Step 2: details form (after a photo, or when logging without one).
  if (photo || manual) {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={styles.rowBetween}>
            <Pressable onPress={() => { setPhoto(null); setManual(false); setAi({ status: 'idle' }); setForm({ name: '', cost: '', protein: '', kcal: '' }); }} accessibilityLabel="Back" style={styles.roundLight}>
              <Ionicons name="chevron-back" size={22} color={colors.ink} />
            </Pressable>
            <Pressable onPress={onClose} accessibilityLabel="Close" style={styles.roundLight}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <Title size={30} style={{ marginTop: 14 }}>Log your plate</Title>
          {photo && (
            <View style={styles.previewWrap}>
              <Image source={{ uri: photo }} style={styles.preview} />
              {ai.status === 'scanning' && (
                <View style={styles.scanOverlay}>
                  <Animated.View style={[styles.scanLine, { left: 16, right: 16, transform: [{ translateY: previewY }] }]} />
                  <BlurView intensity={40} tint="dark" style={styles.scanPill}>
                    <View style={styles.liveDot} />
                    <Text style={styles.pillText}>Scanning your plate…</Text>
                  </BlurView>
                </View>
              )}
            </View>
          )}

          {ai.status === 'done' && (
            <View style={styles.result}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={styles.kcalBig}>{form.kcal || 0}</Text>
                <Text style={styles.kcalUnit}>kcal</Text>
              </View>
              <Muted>{form.protein || 0} g protein · {ai.carbs} g carbs · {ai.fat} g fat</Muted>
              {!!ai.items?.length && (
                <View style={styles.itemRow}>
                  {ai.items.map((it) => <View key={it} style={styles.item}><Text style={styles.itemText}>{it}</Text></View>)}
                </View>
              )}
              <Muted style={{ fontSize: 12, marginTop: 8 }}>
                AI estimate{ai.confidence === 'low' ? ', not very sure' : ''}. Check it and change anything below.
              </Muted>
            </View>
          )}

          <View style={styles.chips}>
            {MEALS.map((m) => <Chip key={m} label={m} active={meal === m} onPress={() => setMeal(m)} />)}
          </View>

          <Field label="What is it?" placeholder="e.g. Chicken stir-fry" value={form.name} onChangeText={onName} autoFocus={!photo} style={{ marginTop: 16 }} />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Field label="Cost €" keyboardType="decimal-pad" placeholder="2.40" value={form.cost} onChangeText={(v) => setForm({ ...form, cost: v })} style={{ flex: 1 }} />
            <Field label="Protein g" keyboardType="decimal-pad" placeholder="38" value={form.protein} onChangeText={(v) => setForm({ ...form, protein: v })} style={{ flex: 1 }} />
            <Field label="Calories" keyboardType="number-pad" placeholder="540" value={form.kcal} onChangeText={(v) => setForm({ ...form, kcal: v })} style={{ flex: 1 }} />
          </View>
          {ai.status === 'failed' && <Text style={styles.scanFail}>{ai.note}</Text>}

          {photo && (
            <View style={styles.shareRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 15 }}>Share to Circle</Text>
                <Muted style={{ fontSize: 13 }}>Friends see the photo and price, never your numbers</Muted>
              </View>
              <Switch value={shared} onValueChange={setShared} trackColor={{ true: colors.red }} />
            </View>
          )}

          {!!error && <Text style={{ color: colors.red, marginTop: 10 }}>{error}</Text>}
          <Button label={saving ? (photo ? 'Uploading photo…' : 'Saving…') : 'Save plate'} kind="red" disabled={saving} onPress={save} style={{ marginTop: 18 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // Step 1: the camera scanner.
  if (!permission) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg, padding: 28 }]}>
        <Ionicons name="camera-outline" size={44} color={colors.ink} />
        <Title size={26} style={{ marginTop: 12, textAlign: 'center' }}>Plate needs your camera</Title>
        <Muted style={{ textAlign: 'center', marginTop: 8 }}>It's only used to snap your meals.</Muted>
        <Button label="Allow camera" onPress={requestPermission} style={{ marginTop: 20, alignSelf: 'stretch' }} />
        <Button label="Log without a photo" kind="light" onPress={() => setManual(true)} style={{ marginTop: 10, alignSelf: 'stretch' }} />
        <Pressable onPress={onClose} style={{ marginTop: 16, padding: 10 }}><Muted>Cancel</Muted></Pressable>
      </View>
    );
  }

  const lineY = scan.interpolate({ inputRange: [0, 1], outputRange: [12, FRAME - 14] });

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cam} style={styles.fill} facing="back" />

      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        <Pressable onPress={onClose} accessibilityLabel="Close">
          <BlurView intensity={40} tint="dark" style={styles.round}><Ionicons name="close" size={22} color="#fff" /></BlurView>
        </Pressable>
        <BlurView intensity={40} tint="dark" style={styles.pill}>
          <View style={styles.liveDot} />
          <Text style={styles.pillText}>Fit your plate in the frame</Text>
        </BlurView>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.frameWrap} pointerEvents="none">
        <View style={styles.frame}>
          <View style={[styles.corner, { top: 0, left: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 26 }]} />
          <View style={[styles.corner, { top: 0, right: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 26 }]} />
          <View style={[styles.corner, { bottom: 0, left: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 26 }]} />
          <View style={[styles.corner, { bottom: 0, right: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 26 }]} />
          <Animated.View style={[styles.scanLine, { transform: [{ translateY: lineY }] }]} />
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 20 }]}>
        <BlurView intensity={40} tint="dark" style={styles.mealPicker}>
          {MEALS.map((m) => (
            <Pressable key={m} onPress={() => setMeal(m)} style={[styles.mealOpt, meal === m && styles.mealOn]}>
              <Text style={[styles.mealText, meal === m && { color: colors.ink }]}>{m}</Text>
            </Pressable>
          ))}
        </BlurView>
        <View style={styles.shutterRow}>
          <View style={{ width: 52 }} />
          <Pressable onPress={takePhoto} accessibilityLabel="Take photo" style={styles.shutter}>
            <View style={styles.shutterInner} />
          </Pressable>
          <Pressable onPress={() => setManual(true)} accessibilityLabel="Log without a photo">
            <BlurView intensity={40} tint="dark" style={styles.sideBtn}><Ionicons name="create-outline" size={22} color="#fff" /></BlurView>
          </Pressable>
        </View>
        {!!error && <Text style={{ color: '#fff', textAlign: 'center', marginTop: 8 }}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  roundLight: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  previewWrap: { marginTop: 14, borderRadius: 22, overflow: 'hidden' },
  preview: { width: '100%', height: 220 },
  scanOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 12 },
  scanPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 36, borderRadius: 18, overflow: 'hidden' },
  result: { backgroundColor: colors.card, borderRadius: 20, padding: 16, marginTop: 14 },
  kcalBig: { fontSize: 40, fontWeight: '900', letterSpacing: -1, color: colors.ink },
  kcalUnit: { fontSize: 17, fontWeight: '600', color: colors.muted },
  itemRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  item: { backgroundColor: colors.bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  itemText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  scanFail: { color: colors.red, fontSize: 13, marginTop: 8 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 16, flexWrap: 'wrap' },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, backgroundColor: colors.card, padding: 14, borderRadius: 18 },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 40, borderRadius: 20, overflow: 'hidden' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
  pillText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  frameWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 160 },
  frame: { width: FRAME, height: FRAME },
  corner: { position: 'absolute', width: 44, height: 44, borderColor: '#fff' },
  scanLine: {
    position: 'absolute', left: 18, right: 18, top: 0, height: 3, borderRadius: 2, backgroundColor: '#ff8f7d',
    shadowColor: colors.red, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 },
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
  mealPicker: { flexDirection: 'row', borderRadius: 22, overflow: 'hidden', padding: 3, marginBottom: 22 },
  mealOpt: { flex: 1, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  mealOn: { backgroundColor: '#fff' },
  mealText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: '#fff', padding: 5 },
  shutterInner: { flex: 1, borderRadius: 40, backgroundColor: '#fff' },
  sideBtn: { width: 52, height: 52, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
