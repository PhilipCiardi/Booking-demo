import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Logo } from '../../components/ui/Logo';
import { Colors } from '../../constants/colors';
import { supabase } from '../../lib/supabase';

function extractParams(url: string): URLSearchParams {
  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const raw = hashIndex >= 0 ? url.slice(hashIndex + 1) : queryIndex >= 0 ? url.slice(queryIndex + 1) : '';
  return new URLSearchParams(raw);
}

export default function ResetPasswordScreen() {
  const url = Linking.useURL();
  const [sessionReady, setSessionReady] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!url) return;
    const params = extractParams(url);
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');

    if (!access_token || !refresh_token) {
      setLinkError('Länken är ogiltig eller har gått ut. Begär en ny återställningslänk.');
      return;
    }

    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) setLinkError(error.message);
      else setSessionReady(true);
    });
  }, [url]);

  async function handleSetPassword() {
    if (!password || password.length < 6) { setError('Minst 6 tecken'); return; }
    if (password !== confirmPassword) { setError('Lösenorden matchar inte'); return; }

    setError(null);
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (error) { setError(error.message); return; }
    setDone(true);
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.hero}>
        <Logo theme="dark" size="md" />
      </View>

      <ScrollView
        style={styles.card}
        contentContainerStyle={styles.cardContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {done ? (
          <View style={styles.successBox}>
            <Text style={styles.successIcon}>✓</Text>
            <Text style={styles.formTitle}>Lösenord uppdaterat!</Text>
            <Text style={styles.formSubtitle}>Du loggas in automatiskt.</Text>
            <Button title="Fortsätt" onPress={() => router.replace('/')} style={{ marginTop: 20 }} />
          </View>
        ) : linkError ? (
          <View style={styles.successBox}>
            <Text style={styles.formTitle}>Länken fungerar inte</Text>
            <Text style={styles.formSubtitle}>{linkError}</Text>
            <Button title="Begär ny länk" onPress={() => router.replace('/(auth)/forgot-password' as any)} style={{ marginTop: 20 }} />
          </View>
        ) : !sessionReady ? (
          <View style={styles.successBox}>
            <ActivityIndicator color={Colors.accent} size="large" />
            <Text style={[styles.formSubtitle, { marginTop: 16 }]}>Verifierar länk...</Text>
          </View>
        ) : (
          <>
            <Text style={styles.formTitle}>Välj nytt lösenord</Text>
            <Text style={styles.formSubtitle}>Minst 6 tecken</Text>

            <Input
              label="Nytt lösenord"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureToggle
            />
            <Input
              label="Bekräfta lösenord"
              placeholder="••••••••"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureToggle
              error={error ?? undefined}
            />

            <Button title="Spara nytt lösenord" onPress={handleSetPassword} loading={saving} style={styles.btn} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.primary },
  hero: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, paddingBottom: 32 },
  card: { backgroundColor: Colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, flexShrink: 0 },
  cardContent: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 48 },
  formTitle: { fontSize: 26, fontWeight: '900', color: Colors.textPrimary, letterSpacing: -0.3, marginBottom: 4, textAlign: 'center' },
  formSubtitle: { fontSize: 14, color: Colors.textMuted, marginBottom: 28, textAlign: 'center', lineHeight: 20 },
  btn: { marginTop: 8 },
  successBox: { alignItems: 'center', paddingVertical: 16 },
  successIcon: { fontSize: 48, color: Colors.success, marginBottom: 12 },
});
