import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

export default function CustomerProfileScreen() {
  const { profile, session, signOut, refreshProfile } = useAuth();
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const initials = profile?.full_name
    ?.split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() ?? '?';

  async function handleSave() {
    if (!session?.user.id) return;
    setSaving(true);
    setSaved(false);

    const { error } = await supabase
      .from('profiles')
      .update({ phone: phone.trim() || null })
      .eq('id', session.user.id);

    setSaving(false);

    if (error) {
      Alert.alert('Fel', error.message);
      return;
    }

    await refreshProfile();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.avatarSection}>
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
          <Text style={styles.name}>{profile?.full_name}</Text>
          <Text style={styles.email}>{session?.user.email}</Text>
        </View>

        <Input
          label="Telefonnummer"
          placeholder="+46 70 000 00 00"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        {saved && (
          <View style={styles.savedBox}>
            <Text style={styles.savedText}>✓ Profil sparad!</Text>
          </View>
        )}

        <Button title="Spara" onPress={handleSave} loading={saving} />

        <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
          <Text style={styles.signOutText}>Logga ut</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48 },

  avatarSection: { alignItems: 'center', marginBottom: 28 },
  avatarPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.accent,
    marginBottom: 12,
  },
  avatarInitials: { fontSize: 30, fontWeight: '700', color: '#fff' },
  name: { fontSize: 20, fontWeight: '800', color: '#fff', marginBottom: 4 },
  email: { fontSize: 13, color: Colors.textMuted },

  savedBox: {
    backgroundColor: Colors.successBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    alignItems: 'center',
  },
  savedText: { color: Colors.success, fontWeight: '600', fontSize: 14 },

  signOutBtn: { marginTop: 28, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24 },
  signOutText: { color: Colors.error, fontSize: 15, fontWeight: '500' },
});
