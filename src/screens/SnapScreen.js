import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, Animated, Image, ScrollView, KeyboardAvoidingView, Platform, Switch, Easing,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store';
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
      const pic = await cam.current?.takePictureAsync({ quality: 0.5 });
      if (pic?.uri) setPhoto(pic.uri);
    } catch (e) {
      setError('Could not take the photo. Try again.');
    }
  };

  const save = () => {
    if (!form.name.trim()) return setError('Add a name for the meal.');
    addMeal({
      meal,
      name: form.name.trim(),
      cost: parseFloat(form.cost) || 0,
      protein: parseFloat(form.protein) || 0,
      kcal: parseFloat(form.kcal) || 0,
      photo,
      shared: shared && !!photo,
    });
    onSaved();
  };

  // Step 2: details form (after a photo, or when logging without one).
  if (photo || manual) {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={styles.rowBetween}>
            <Pressable onPress={() => { setPhoto(null); setManual(false); }} accessibilityLabel="Back" style={styles.roundLight}>
              <Ionicons name="chevron-back" size={22} color={colors.ink} />
            </Pressable>
            <Pressable onPress={onClose} accessibilityLabel="Close" style={styles.roundLight}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <Title size={30} style={{ marginTop: 14 }}>Log your plate</Title>
          {photo && <Image source={{ uri: photo }} style={styles.preview} />}

          <View style={styles.chips}>
            {MEALS.map((m) => <Chip key={m} label={m} active={meal === m} onPress={() => setMeal(m)} />)}
          </View>

          <Field label="What is it?" placeholder="e.g. Chicken stir-fry" value={form.name} onChangeText={onName} autoFocus={!photo} style={{ marginTop: 16 }} />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Field label="Cost €" keyboardType="decimal-pad" placeholder="2.40" value={form.cost} onChangeText={(v) => setForm({ ...form, cost: v })} style={{ flex: 1 }} />
            <Field label="Protein g" keyboardType="decimal-pad" placeholder="38" value={form.protein} onChangeText={(v) => setForm({ ...form, protein: v })} style={{ flex: 1 }} />
            <Field label="Calories" keyboardType="number-pad" placeholder="540" value={form.kcal} onChangeText={(v) => setForm({ ...form, kcal: v })} style={{ flex: 1 }} />
          </View>
          <Muted style={{ fontSize: 12, marginTop: 8 }}>AI scanning will fill these in automatically in a later version.</Muted>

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
          <Button label="Save plate" kind="red" onPress={save} style={{ marginTop: 18 }} />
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
  preview: { width: '100%', height: 220, borderRadius: 22, marginTop: 14 },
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
