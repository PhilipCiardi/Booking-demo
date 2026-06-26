import { Link } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Logo } from '../../components/ui/Logo';
import { Colors } from '../../constants/colors';
import { supabase } from '../../lib/supabase';

export default function SignupScreen() {
  const [accountType, setAccountType] = useState<'staff' | 'customer'>('staff');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  function validate() {
    const e: Record<string, string> = {};
    if (!fullName.trim()) e.fullName = 'Namn krävs';
    if (!email) e.email = 'E-post krävs';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Ogiltig e-postadress';
    if (!password || password.length < 6) e.password = 'Minst 6 tecken';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSignup() {
    if (!validate()) return;
    setLoading(true);
    setMessage(null);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: accountType,
          full_name: fullName.trim(),
          phone: phone.trim() || null,
        },
      },
    });

    setLoading(false);

    if (error) {
      setMessage({ text: error.message, type: 'error' });
      return;
    }

    setMessage({
      text: 'Konto skapat! Om du behöver bekräfta din e-post ser du en länk i din inkorg — annars kan du logga in direkt.',
      type: 'success',
    });
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Hero */}
      <View style={styles.hero}>
        <Logo theme="dark" size="md" />
      </View>

      {/* Form card */}
      <ScrollView
        style={styles.card}
        contentContainerStyle={styles.cardContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <Text style={styles.formTitle}>Skapa konto</Text>
        <Text style={styles.formSubtitle}>
          {accountType === 'staff' ? 'Registrera dig som personal' : 'Registrera dig för att boka och följa dina event'}
        </Text>

        <View style={styles.typeRow}>
          <TouchableOpacity
            style={[styles.typePill, accountType === 'staff' && styles.typePillActive]}
            onPress={() => setAccountType('staff')}
            activeOpacity={0.8}
          >
            <Text style={[styles.typePillText, accountType === 'staff' && styles.typePillTextActive]}>
              Jag vill jobba extra
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typePill, accountType === 'customer' && styles.typePillActive]}
            onPress={() => setAccountType('customer')}
            activeOpacity={0.8}
          >
            <Text style={[styles.typePillText, accountType === 'customer' && styles.typePillTextActive]}>
              Jag vill boka personal
            </Text>
          </TouchableOpacity>
        </View>

        <Input
          label="Fullständigt namn"
          placeholder="Anna Andersson"
          value={fullName}
          onChangeText={setFullName}
          error={errors.fullName}
          autoCapitalize="words"
        />
        <Input
          label="E-post"
          placeholder="din@email.com"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
        />
        <Input
          label="Telefon (valfritt)"
          placeholder="070-123 45 67"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
        <Input
          label="Lösenord"
          placeholder="Minst 6 tecken"
          value={password}
          onChangeText={setPassword}
          secureToggle
          error={errors.password}
        />

        <Button title="Skapa konto" onPress={handleSignup} loading={loading} style={styles.btn} />

        {message && (
          <View style={[styles.msgBox, message.type === 'success' ? styles.msgSuccess : styles.msgError]}>
            <Text style={styles.msgText}>{message.text}</Text>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>Har du redan ett konto? </Text>
          <Link href="/(auth)/login" style={styles.link}>Logga in</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.primary },

  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 56,
    paddingBottom: 28,
  },

  card: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  cardContent: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 48,
  },

  formTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  formSubtitle: { fontSize: 14, color: Colors.textMuted, marginBottom: 20 },

  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  typePill: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: 'center',
  },
  typePillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  typePillText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary, textAlign: 'center' },
  typePillTextActive: { color: '#fff' },

  btn: { marginTop: 8 },
  errorText: { fontSize: 12, color: Colors.error, marginBottom: 8 },

  msgBox: { marginTop: 14, borderRadius: 10, padding: 14, borderWidth: 1 },
  msgSuccess: { backgroundColor: Colors.successBg, borderColor: '#6ee7b7' },
  msgError: { backgroundColor: Colors.errorBg, borderColor: '#fca5a5' },
  msgText: { fontSize: 14, color: Colors.textPrimary, lineHeight: 20 },

  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  footerText: { color: Colors.textMuted, fontSize: 14 },
  link: { color: Colors.accent, fontSize: 14, fontWeight: '700' },
});
