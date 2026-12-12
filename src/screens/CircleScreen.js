import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Text, Image, StyleSheet, Pressable, RefreshControl, Share, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';
import { supabase, photoUrl, friendlyError } from '../lib/supabase';
import { colors, radius } from '../theme';
import { Card, Title, Muted, Field, Button } from '../components/ui';
import { euro, timeAgo } from '../utils';

const REACTIONS = ['Looks good', 'Recipe?', 'Making this'];
const TINTS = [['#ffd9c7', '#9a3412'], ['#d4e4ff', '#1e40af'], ['#dcf2d0', '#3f6212'], ['#efe0ff', '#6b21a8'], ['#fde68a', '#92400e']];
const tintFor = (id) => TINTS[[...String(id)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TINTS.length];
const initials = (name) => (name || '?').trim().slice(0, 2).toUpperCase();

function NoCircle() {
  const { createCircle, joinCircle, settings } = useStore();
  const [name, setName] = useState(`${settings.college} crew`);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const run = async (which) => {
    setError('');
    setBusy(which);
    try {
      if (which === 'create') {
        if (!name.trim()) throw new Error('Give your circle a name.');
        await createCircle(name.trim());
      } else {
        if (code.trim().length < 4) throw new Error('Type the code your friend sent you.');
        await joinCircle(code.trim());
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <Muted style={{ marginTop: 4 }}>Share plates and streaks with friends. Never your numbers.</Muted>
      <Card style={{ marginTop: 20 }}>
        <Text style={styles.h2}>Join a friend's circle</Text>
        <Field label="Invite code" placeholder="e.g. 7F3K2A" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" style={{ marginTop: 12 }} />
        <Button label={busy === 'join' ? 'Joining…' : 'Join circle'} disabled={!!busy} onPress={() => run('join')} style={{ marginTop: 12 }} />
      </Card>
      <Text style={styles.or}>or</Text>
      <Card>
        <Text style={styles.h2}>Start your own</Text>
        <Field label="Circle name" value={name} onChangeText={setName} style={{ marginTop: 12 }} />
        <Button label={busy === 'create' ? 'Creating…' : 'Create circle'} kind="red" disabled={!!busy} onPress={() => run('create')} style={{ marginTop: 12 }} />
      </Card>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </>
  );
}

function Post({ p, me, onReact }) {
  const [bg, ink] = tintFor(p.user_id);
  const isMe = p.user_id === me;
  return (
    <Card style={{ marginTop: 14, padding: 12 }}>
      <View style={styles.postHead}>
        <View style={[styles.av, { backgroundColor: isMe ? colors.ink : bg }]}>
          <Text style={{ color: isMe ? '#fff' : ink, fontWeight: '700' }}>{initials(p.author)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', fontSize: 15 }}>{isMe ? 'You' : p.author}</Text>
          <Muted style={{ fontSize: 12 }}>{p.meal} · {timeAgo(Date.parse(p.created_at))}</Muted>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="flame" size={15} color={colors.red} />
          <Text style={{ fontWeight: '700' }}>{p.streak}</Text>
        </View>
      </View>
      <View>
        <Image source={{ uri: photoUrl(p.photo_path) }} style={styles.photo} />
        <View style={styles.priceTag}><Text style={styles.priceText}>{euro(p.cost)}</Text></View>
      </View>
      <Text style={{ fontSize: 15, marginTop: 10, marginHorizontal: 4 }}>{p.name}</Text>
      <View style={styles.reactRow}>
        {REACTIONS.map((r) => {
          const on = p.my_reaction === r;
          const n = (p.reactions && p.reactions[r]) || 0;
          return (
            <Pressable key={r} disabled={isMe} onPress={() => onReact(p, r)} style={[styles.react, on && styles.reactOn, isMe && { opacity: 0.6 }]}>
              <Text style={[styles.reactText, on && { color: '#fff' }]}>{r}{n ? ` · ${n}` : ''}</Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function CircleFeed() {
  const { circle, user, leaveCircle, meals } = useStore();
  const [feed, setFeed] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const [f, p] = await Promise.all([
      supabase.rpc('circle_feed', { p_circle: circle.id }),
      supabase.rpc('circle_people', { p_circle: circle.id }),
    ]);
    if (f.error || p.error) setError(friendlyError(f.error || p.error));
    else {
      setFeed(f.data);
      setPeople(p.data);
    }
    setLoading(false);
  }, [circle.id]);

  // Reload when the circle changes or you log a new plate.
  useEffect(() => { load(); }, [load, meals.length]);

  const react = async (post, kind) => {
    const removing = post.my_reaction === kind;
    // Update the screen straight away, then save.
    setFeed((fs) => fs.map((x) => {
      if (x.id !== post.id) return x;
      const counts = { ...(x.reactions || {}) };
      if (x.my_reaction) counts[x.my_reaction] = Math.max(0, (counts[x.my_reaction] || 1) - 1);
      if (!removing) counts[kind] = (counts[kind] || 0) + 1;
      return { ...x, reactions: counts, my_reaction: removing ? null : kind };
    }));
    const res = removing
      ? await supabase.from('reactions').delete().eq('meal_id', post.id).eq('user_id', user.id)
      : await supabase.from('reactions').upsert({ meal_id: post.id, user_id: user.id, kind });
    if (res.error) load();
  };

  const invite = () =>
    Share.share({ message: `Join my Plate circle "${circle.name}". Open Plate, go to Circle and enter the code ${circle.code}` });

  const confirmLeave = () =>
    Alert.alert('Leave this circle?', `You can rejoin later with the code ${circle.code}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => leaveCircle().catch((e) => Alert.alert(friendlyError(e))) },
    ]);

  const postedToday = people.filter((p) => p.posted_today).length;

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
    >
      <Muted style={{ marginTop: 2 }}>{circle.name} · {postedToday} of {people.length} logged today</Muted>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 14 }}>
        {people.map((f) => {
          const me = f.user_id === user.id;
          const [bg, ink] = tintFor(f.user_id);
          return (
            <View key={f.user_id} style={{ alignItems: 'center', width: 62 }}>
              <View style={[styles.ring, !f.posted_today && { borderColor: colors.line }]}>
                <View style={[styles.avBig, { backgroundColor: me ? colors.ink : bg }]}>
                  <Text style={{ color: me ? '#fff' : ink, fontWeight: '700' }}>{initials(f.name)}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 12, marginTop: 4, fontWeight: '500' }} numberOfLines={1}>{me ? 'You' : f.name}</Text>
            </View>
          );
        })}
        <Pressable onPress={invite} style={{ alignItems: 'center', width: 62 }} accessibilityLabel="Invite friends">
          <View style={[styles.ring, { borderColor: colors.line }]}>
            <View style={[styles.avBig, { backgroundColor: colors.card }]}><Ionicons name="add" size={22} color={colors.ink} /></View>
          </View>
          <Text style={{ fontSize: 12, marginTop: 4, color: colors.muted }}>Invite</Text>
        </Pressable>
      </ScrollView>

      <Pressable onPress={invite}>
        <Card style={styles.codeCard}>
          <View style={{ flex: 1 }}>
            <Muted style={{ fontSize: 12 }}>Invite code</Muted>
            <Text style={styles.code}>{circle.code}</Text>
          </View>
          <View style={styles.shareBtn}><Ionicons name="share-outline" size={18} color="#fff" /><Text style={{ color: '#fff', fontWeight: '700' }}>Share</Text></View>
        </Card>
      </Pressable>

      {!!error && <Text style={styles.error}>{error}</Text>}
      {!loading && feed.length === 0 && !error && (
        <Card style={{ marginTop: 14, alignItems: 'center', paddingVertical: 28 }}>
          <Ionicons name="camera-outline" size={32} color={colors.muted} />
          <Text style={[styles.h2, { marginTop: 8 }]}>No plates yet this week</Text>
          <Muted style={{ textAlign: 'center', marginTop: 4 }}>Snap a meal with "Share to Circle" on, or invite friends.</Muted>
        </Card>
      )}
      {feed.map((p) => <Post key={p.id} p={p} me={user.id} onReact={react} />)}

      <Pressable onPress={confirmLeave} style={{ alignSelf: 'center', padding: 14, marginTop: 10 }}>
        <Muted>Leave circle</Muted>
      </Pressable>
    </ScrollView>
  );
}

export default function CircleScreen() {
  const insets = useSafeAreaInsets();
  const { circle } = useStore();
  return (
    <View style={{ flex: 1, paddingTop: insets.top + 12 }}>
      <Title style={{ paddingHorizontal: 20 }}>Circle</Title>
      {circle ? <CircleFeed /> : <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }} keyboardShouldPersistTaps="handled"><NoCircle /></ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 17, fontWeight: '700', color: colors.ink },
  or: { textAlign: 'center', color: colors.muted, marginVertical: 12 },
  error: { color: colors.red, marginTop: 12 },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, marginBottom: 10 },
  av: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 60, height: 60, borderRadius: 30, borderWidth: 2.5, borderColor: colors.red, padding: 3 },
  avBig: { flex: 1, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: 260, borderRadius: radius.md, backgroundColor: colors.line },
  priceTag: { position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  priceText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  reactRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  react: { minHeight: 38, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  reactOn: { backgroundColor: colors.red, borderColor: colors.red },
  reactText: { fontWeight: '600', fontSize: 14, color: colors.ink },
  codeCard: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  code: { fontSize: 26, fontWeight: '900', letterSpacing: 3, color: colors.ink },
  shareBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.ink, paddingHorizontal: 16, height: 44, borderRadius: 22 },
});
