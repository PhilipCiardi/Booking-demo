import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StarRating } from '../../components/ui/StarRating';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

const ROLES = ['Servitör', 'Bartender', 'Värd'];
const SPECIALTIES = [
  'Vinservering', 'Cocktails', 'Bröllop', 'Företagsevent',
  'Catering', 'Barista', 'Stor grupp-erfarenhet', 'Köksbiträde',
];

const APPROVAL_LABELS = {
  pending:  { label: 'Väntar granskning', color: Colors.warning,  bg: Colors.warningBg },
  approved: { label: 'Godkänd',           color: Colors.success,  bg: Colors.successBg },
  rejected: { label: 'Ej godkänd',        color: Colors.error,    bg: Colors.errorBg },
};

export default function StaffProfileScreen() {
  const { profile, session, signOut, refreshProfile } = useAuth();

  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [experience, setExperience] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [yearsExperience, setYearsExperience] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');

  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!session?.user.id) return;
    supabase
      .from('staff_details')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          setExperience(data.experience ?? '');
          setSelectedRoles(data.roles ?? []);
          setSelectedSpecialties(data.specialties ?? []);
          setYearsExperience(data.years_experience != null ? String(data.years_experience) : '');
          setAvatarUrl(data.avatar_url ?? null);
          setApprovalStatus(data.approval_status ?? 'pending');
        }
      });
    supabase
      .from('staff_ratings')
      .select('rating')
      .eq('staff_id', session.user.id)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const avg = data.reduce((s, r) => s + r.rating, 0) / data.length;
          setAvgRating(Math.round(avg * 10) / 10);
        }
      });
  }, [session?.user.id]);

  function toggleRole(role: string) {
    setSelectedRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );
  }

  function toggleSpecialty(specialty: string) {
    setSelectedSpecialties(prev =>
      prev.includes(specialty) ? prev.filter(s => s !== specialty) : [...prev, specialty]
    );
  }

  async function pickAvatar() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Behörighet saknas', 'Tillåt åtkomst till foton för att kunna byta profilbild.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets[0]) return;

    setUploading(true);
    try {
      const uri = result.assets[0].uri;
      const response = await fetch(uri);
      const blob = await response.blob();
      const filePath = `${session!.user.id}/avatar.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, blob, { contentType: 'image/jpeg', upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const url = `${data.publicUrl}?t=${Date.now()}`;

      await supabase.from('staff_details').upsert({ id: session!.user.id, avatar_url: url });
      setAvatarUrl(url);
    } catch {
      Alert.alert('Fel', 'Kunde inte ladda upp profilbilden. Försök igen.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (!session?.user.id) return;
    setSaving(true);
    setSaved(false);

    const [{ error: profileError }, { error: detailsError }] = await Promise.all([
      supabase
        .from('profiles')
        .update({ phone: phone.trim() || null })
        .eq('id', session.user.id),
      supabase
        .from('staff_details')
        .upsert({
          id: session.user.id,
          experience: experience.trim() || null,
          roles: selectedRoles,
          specialties: selectedSpecialties,
          years_experience: yearsExperience ? parseInt(yearsExperience, 10) : null,
          avatar_url: avatarUrl,
        }),
    ]);

    setSaving(false);

    if (profileError || detailsError) {
      Alert.alert('Fel', (profileError ?? detailsError)?.message ?? 'Kunde inte spara profilen.');
      return;
    }

    await refreshProfile();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const approval = APPROVAL_LABELS[approvalStatus];
  const initials = profile?.full_name
    ?.split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() ?? '?';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container}>

        {/* Avatar */}
        <View style={styles.avatarSection}>
          <TouchableOpacity style={styles.avatarWrap} onPress={pickAvatar} activeOpacity={0.8}>
            {uploading ? (
              <View style={styles.avatarPlaceholder}>
                <ActivityIndicator color={Colors.accent} />
              </View>
            ) : avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
            )}
            <View style={styles.avatarEditBadge}>
              <Text style={styles.avatarEditText}>✎</Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.name}>{profile?.full_name}</Text>
          {avgRating !== null && (
            <View style={styles.ratingRow}>
              <StarRating value={Math.round(avgRating)} size={18} />
              <Text style={styles.ratingLabel}>{avgRating.toFixed(1)} / 5</Text>
            </View>
          )}
          <View style={[styles.statusBadge, { backgroundColor: approval.bg, marginTop: avgRating !== null ? 8 : 8 }]}>
            <Text style={[styles.statusText, { color: approval.color }]}>{approval.label}</Text>
          </View>
        </View>

        {/* Phone */}
        <Input
          label="Telefonnummer"
          placeholder="+46 70 000 00 00"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        {/* Roles */}
        <Text style={styles.sectionTitle}>Roller jag kan arbeta som</Text>
        <View style={styles.pillRow}>
          {ROLES.map(role => (
            <TouchableOpacity
              key={role}
              style={[styles.pill, selectedRoles.includes(role) && styles.pillActive]}
              onPress={() => toggleRole(role)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, selectedRoles.includes(role) && styles.pillTextActive]}>
                {role}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Years of experience */}
        <Input
          label="Antal års erfarenhet"
          placeholder="t.ex. 3"
          value={yearsExperience}
          onChangeText={setYearsExperience}
          keyboardType="numeric"
        />

        {/* Specialties / competency categories */}
        <Text style={styles.sectionTitle}>Kompetenser</Text>
        <View style={styles.pillRow}>
          {SPECIALTIES.map(specialty => (
            <TouchableOpacity
              key={specialty}
              style={[styles.pill, selectedSpecialties.includes(specialty) && styles.pillActive]}
              onPress={() => toggleSpecialty(specialty)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, selectedSpecialties.includes(specialty) && styles.pillTextActive]}>
                {specialty}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Experience */}
        <Input
          label="Erfarenhet"
          placeholder="Berätta om din bakgrund, t.ex. 3 år som bartender på..."
          value={experience}
          onChangeText={setExperience}
          multiline
          numberOfLines={4}
        />

        {saved && (
          <View style={styles.savedBox}>
            <Text style={styles.savedText}>✓ Profil sparad!</Text>
          </View>
        )}

        <Button title="Spara profil" onPress={handleSave} loading={saving} />

        <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
          <Text style={styles.signOutText}>Logga ut</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  container: { padding: 20, paddingBottom: 48 },

  avatarSection: { alignItems: 'center', marginBottom: 28 },
  avatarWrap: { position: 'relative', marginBottom: 12 },
  avatarImg: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: Colors.accent },
  avatarPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.accent,
  },
  avatarInitials: { fontSize: 30, fontWeight: '700', color: '#fff' },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.background,
  },
  avatarEditText: { fontSize: 13, color: '#fff' },
  name: { fontSize: 20, fontWeight: '800', color: '#fff', marginBottom: 8 },
  statusBadge: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: { fontSize: 12, fontWeight: '600' },

  sectionTitle: { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 10 },
  pillRow: { flexDirection: 'row', gap: 10, marginBottom: 20, flexWrap: 'wrap' },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  pillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pillText: { fontSize: 14, color: Colors.textSecondary, fontWeight: '500' },
  pillTextActive: { color: '#fff' },

  savedBox: {
    backgroundColor: Colors.successBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    alignItems: 'center',
  },
  savedText: { color: Colors.success, fontWeight: '600', fontSize: 14 },

  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  ratingLabel: { fontSize: 13, color: Colors.textMuted, fontWeight: '600' },

  signOutBtn: { marginTop: 28, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24 },
  signOutText: { color: Colors.error, fontSize: 15, fontWeight: '500' },
});
