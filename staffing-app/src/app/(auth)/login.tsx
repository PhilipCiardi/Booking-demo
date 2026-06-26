import { Link } from 'expo-router';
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

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function validate() {
    const e: typeof errors = {};
    if (!email) e.email = 'E-post krävs';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Ogiltig e-postadress';
    if (!password) e.password = 'Lösenord krävs';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleLogin() {
    if (!validate()) return;
    setLoading(true);
    setErrorMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setErrorMsg(error.message);
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Hero */}
      <View style={styles.hero}>
        <Logo theme="dark" size="lg" />
        <Text style={styles.tagline}>Din partner för professionell{'\n'}eventpersonal</Text>
      </View>

      {/* Form card */}
      <ScrollView
        style={styles.card}
        contentContainerStyle={styles.cardContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <Text style={styles.formTitle}>Logga in</Text>
        <Text style={styles.formSubtitle}>Välkommen tillbaka</Text>

        <Input
          label="E-post"
          placeholder="din@email.com"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
        />
        <Input
          label="Lösenord"
          placeholder="••••••••"
          value={password}
          onChangeText={setPassword}
          secureToggle
          error={errors.password}
        />

        <Button title="Logga in" onPress={handleLogin} loading={loading} style={styles.btn} />

        <Link href={'/(auth)/forgot-password' as any} style={styles.forgotLink}>Glömt lösenord?</Link>

        {errorMsg && (
          <View style={styles.errorBox}>
            <Text style={styles.errorBoxText}>{errorMsg}</Text>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>Har du inget konto? </Text>
          <Link href="/(auth)/signup" style={styles.link}>Registrera dig</Link>
        </View>

        <View style={styles.bookingDivider} />

        <Link href={'/boka' as any} style={styles.bookingLink}>
          Vill du boka personal till ditt event? →
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.primary },

  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingBottom: 32,
    paddingHorizontal: 24,
    gap: 20,
  },
  tagline: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    letterSpacing: 0.4,
  },

  card: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    flexShrink: 0,
  },
  cardContent: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 48,
  },

  formTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 28,
  },

  btn: { marginTop: 8 },

  forgotLink: {
    textAlign: 'center',
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 16,
  },

  errorBox: {
    marginTop: 14,
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    padding: 14,
  },
  errorBoxText: { fontSize: 14, color: Colors.error },

  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 28 },
  footerText: { color: Colors.textMuted, fontSize: 14 },
  link: { color: Colors.accent, fontSize: 14, fontWeight: '700' },

  bookingDivider: { height: 1, backgroundColor: Colors.border, marginTop: 24, marginBottom: 20 },
  bookingLink: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});
