import * as Linking from 'expo-linking';
import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import {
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

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit() {
    if (!email) { setError('E-post krävs'); return; }
    if (!/\S+@\S+\.\S+/.test(email)) { setError('Ogiltig e-postadress'); return; }

    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL('reset-password'),
    });
    setLoading(false);

    if (error) { setError(error.message); return; }
    setSent(true);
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
        {sent ? (
          <View style={styles.successBox}>
            <Text style={styles.successIcon}>✓</Text>
            <Text style={styles.formTitle}>Kolla din e-post</Text>
            <Text style={styles.formSubtitle}>
              Vi har skickat en länk till {email} för att återställa ditt lösenord.
            </Text>
            <Button title="Tillbaka till inloggning" onPress={() => router.replace('/(auth)/login')} style={{ marginTop: 20 }} />
          </View>
        ) : (
          <>
            <Text style={styles.formTitle}>Glömt lösenord?</Text>
            <Text style={styles.formSubtitle}>Ange din e-post och vi skickar en återställningslänk</Text>

            <Input
              label="E-post"
              placeholder="din@email.com"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              error={error ?? undefined}
              autoCapitalize="none"
            />

            <Button title="Skicka återställningslänk" onPress={handleSubmit} loading={loading} style={styles.btn} />

            <View style={styles.footer}>
              <Link href="/(auth)/login" style={styles.link}>← Tillbaka till inloggning</Link>
            </View>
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
  footer: { alignItems: 'center', marginTop: 24 },
  link: { color: Colors.accent, fontSize: 14, fontWeight: '700' },
  successBox: { alignItems: 'center', paddingVertical: 16 },
  successIcon: { fontSize: 48, color: Colors.success, marginBottom: 12 },
});
