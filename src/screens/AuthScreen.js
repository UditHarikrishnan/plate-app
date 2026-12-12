import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase, friendlyError } from '../lib/supabase';
import { colors, LINKS } from '../theme';
import { Button, Field, Muted } from '../components/ui';

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [college, setCollege] = useState('DCU');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [over16, setOver16] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async () => {
    setError('');
    setNotice('');
    if (!email.trim() || !password) return setError('Add your email and a password.');
    if (mode === 'signup' && !name.trim()) return setError('Add your first name.');
    if (mode === 'signup' && !over16) return setError('Plate is for people aged 16 and over.');
    if (mode === 'signup' && !agreed) return setError('Tick the box to agree to the Terms and Privacy policy.');
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error: e } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: name.trim(), college: college.trim() || 'DCU', age_16_plus: true, terms_accepted_at: new Date().toISOString() } },
        });
        if (e) throw e;
        if (!data.session) setNotice('Check your email and tap the link to confirm, then sign in.');
      } else {
        const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (e) throw e;
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 60, padding: 24, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>Plate<Text style={{ color: colors.red }}>.</Text></Text>
        <Text style={styles.tag}>Eat well and get stronger on a student budget, with your friends.</Text>

        <View style={styles.switch}>
          {[['signup', 'Create account'], ['signin', 'Sign in']].map(([k, label]) => (
            <Pressable key={k} onPress={() => { setMode(k); setError(''); setNotice(''); }} style={[styles.opt, mode === k && styles.optOn]}>
              <Text style={[styles.optText, mode === k && { color: '#fff' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {mode === 'signup' && (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Field label="First name" value={name} onChangeText={setName} autoCapitalize="words" style={{ flex: 1 }} />
            <Field label="College" value={college} onChangeText={setCollege} style={{ flex: 1 }} />
          </View>
        )}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={{ marginTop: 12 }} />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'signup' ? 'new-password' : 'password'} style={{ marginTop: 12 }} />
        {mode === 'signup' && <Muted style={{ fontSize: 12, marginTop: 6 }}>At least 6 characters.</Muted>}
        {mode === 'signup' && (
          <Pressable
            onPress={() => setOver16(!over16)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: over16 }}
            style={styles.check}
          >
            <Ionicons name={over16 ? 'checkbox' : 'square-outline'} size={24} color={over16 ? colors.red : colors.muted} />
            <Text style={styles.checkText}>I'm 16 or older</Text>
          </Pressable>
        )}
        {mode === 'signup' && (
          <View style={[styles.check, { alignItems: 'flex-start' }]}>
            <Pressable
              onPress={() => setAgreed(!agreed)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreed }}
              accessibilityLabel="I agree to the Terms and Privacy policy"
              hitSlop={10}
            >
              <Ionicons name={agreed ? 'checkbox' : 'square-outline'} size={24} color={agreed ? colors.red : colors.muted} />
            </Pressable>
            <Text style={[styles.checkText, { flex: 1, fontSize: 15, lineHeight: 21 }]} onPress={() => setAgreed(!agreed)}>
              I agree to the{' '}
              <Text style={styles.link} onPress={() => Linking.openURL(LINKS.terms)}>Terms and Privacy policy</Text>
              , including Plate storing the food and workouts I log.
            </Text>
          </View>
        )}

        {!!error && <Text style={styles.error}>{error}</Text>}
        {!!notice && <Text style={styles.notice}>{notice}</Text>}

        <Button
          label={busy ? 'One moment…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          kind="red"
          disabled={busy}
          onPress={submit}
          style={{ marginTop: 20 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  logo: { fontSize: 48, fontWeight: '900', letterSpacing: -1.5, color: colors.ink },
  tag: { fontSize: 17, color: colors.muted, marginTop: 8, lineHeight: 24 },
  switch: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 999, padding: 4, marginTop: 32, borderWidth: 1, borderColor: colors.line },
  opt: { flex: 1, height: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  optOn: { backgroundColor: colors.ink },
  optText: { fontWeight: '700', fontSize: 15, color: colors.ink },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, minHeight: 44 },
  link: { color: colors.ink, fontWeight: '700', textDecorationLine: 'underline' },
  checkText: { fontSize: 16, color: colors.ink, fontWeight: '500' },
  error: { color: colors.red, marginTop: 12, fontSize: 14 },
  notice: { color: colors.ink, marginTop: 12, fontSize: 14, backgroundColor: colors.card, padding: 12, borderRadius: 12 },
});
