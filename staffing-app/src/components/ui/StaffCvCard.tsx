import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { StarRating } from './StarRating';

interface StaffCvCardProps {
  fullName: string;
  avatarUrl: string | null;
  avgRating: number | null;
  yearsExperience: number | null;
  roles: string[];
  specialties: string[];
  experience: string | null;
}

export function StaffCvCard({
  fullName,
  avatarUrl,
  avgRating,
  yearsExperience,
  roles,
  specialties,
  experience,
}: StaffCvCardProps) {
  const initials = fullName
    .split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
        )}
        <View style={styles.headerInfo}>
          <Text style={styles.name}>{fullName}</Text>
          {avgRating !== null && (
            <View style={styles.ratingRow}>
              <StarRating value={Math.round(avgRating)} size={14} />
              <Text style={styles.ratingLabel}>{avgRating.toFixed(1)} / 5</Text>
            </View>
          )}
          {yearsExperience !== null && yearsExperience > 0 && (
            <Text style={styles.years}>{yearsExperience} års erfarenhet</Text>
          )}
        </View>
      </View>

      {roles.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Roller</Text>
          <View style={styles.tagRow}>
            {roles.map(r => (
              <View key={r} style={styles.tag}>
                <Text style={styles.tagText}>{r}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {specialties.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Kompetenser</Text>
          <View style={styles.tagRow}>
            {specialties.map(s => (
              <View key={s} style={styles.specialtyTag}>
                <Text style={styles.specialtyTagText}>{s}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {experience && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Erfarenhet</Text>
          <Text style={styles.experienceText}>{experience}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: Colors.accent },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.accent,
  },
  avatarInitials: { fontSize: 22, fontWeight: '700', color: '#fff' },
  headerInfo: { flex: 1 },
  name: { fontSize: 17, fontWeight: '800', color: Colors.textPrimary },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  ratingLabel: { fontSize: 12, color: Colors.textMuted, fontWeight: '600' },
  years: { fontSize: 12, color: Colors.textMuted, marginTop: 4, fontWeight: '500' },

  section: { gap: 8 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    backgroundColor: Colors.background,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tagText: { fontSize: 12, color: Colors.textPrimary, fontWeight: '600' },
  specialtyTag: {
    backgroundColor: Colors.accentLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  specialtyTagText: { fontSize: 12, color: Colors.accentDark, fontWeight: '600' },
  experienceText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
});
