import { router, useLocalSearchParams } from 'expo-router';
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
import { Button } from '../components/ui/Button';
import { DateInput } from '../components/ui/DateInput';
import { Input } from '../components/ui/Input';
import { Logo } from '../components/ui/Logo';
import { TimeInput } from '../components/ui/TimeInput';
import { Colors } from '../constants/colors';
import { useAuth } from '../context/AuthContext';
import { notifyAllAdmins } from '../lib/notifications';
import { supabase } from '../lib/supabase';

const EVENT_TYPES = ['Bröllop', 'Fest', 'Företagsevent', 'Gala', 'Annat'];
const ROLES = ['Servitör', 'Bartender', 'Värd'];

export default function BookingScreen() {
  const params = useLocalSearchParams<{ eventType?: string }>();
  const { profile, session } = useAuth();
  const isCustomer = profile?.role === 'customer';
  const [contactName, setContactName] = useState(isCustomer ? profile?.full_name ?? '' : '');
  const [contactEmail, setContactEmail] = useState(isCustomer ? session?.user.email ?? '' : '');
  const [contactPhone, setContactPhone] = useState(isCustomer ? profile?.phone ?? '' : '');
  const [eventType, setEventType] = useState(params.eventType ?? '');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [staffCount, setStaffCount] = useState(1);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);

  function toggleRole(role: string) {
    setSelectedRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!contactName.trim()) e.contactName = 'Namn krävs';
    if (!contactEmail) e.contactEmail = 'E-post krävs';
    else if (!/\S+@\S+\.\S+/.test(contactEmail)) e.contactEmail = 'Ogiltig e-postadress';
    if (!eventType) e.eventType = 'Välj typ av event';
    if (!date) e.date = 'Datum krävs';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) e.date = 'Format: ÅÅÅÅ-MM-DD';
    if (!location.trim()) e.location = 'Plats krävs';
    if (selectedRoles.length === 0) e.roles = 'Välj minst en roll';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit() {
    if (!validate()) return;
    setLoading(true);

    const { error } = await supabase.from('customer_requests').insert({
      customer_id: isCustomer ? session?.user.id ?? null : null,
      contact_name: contactName.trim(),
      contact_email: contactEmail.trim(),
      contact_phone: contactPhone.trim() || null,
      event_type: eventType,
      event_date: date,
      event_time: time || null,
      location: location.trim(),
      staff_count: staffCount,
      roles_needed: selectedRoles,
      description: description.trim() || null,
    });

    setLoading(false);

    if (error) {
      setErrors({ submit: error.message });
      return;
    }

    notifyAllAdmins(
      'Ny kundförfrågan!',
      `${eventType} – ${date}${location.trim() ? ` · ${location.trim()}` : ''}`,
    );

    setSuccess(true);
  }

  if (success) {
    return (
      <View style={styles.root}>
        <View style={styles.successContainer}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={styles.successTitle}>Förfrågan skickad!</Text>
          <Text style={styles.successText}>
            Tack {contactName.split(' ')[0]}! Vi återkommer till dig på {contactEmail} så snart vi har personal tillgänglig.
          </Text>
          <Button
            title="Stäng"
            onPress={() => router.replace((isCustomer ? '/(customer)/dashboard' : '/(auth)/login') as any)}
            style={{ marginTop: 24 }}
          />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.hero}>
        <Logo theme="dark" size="md" />
        <Text style={styles.tagline}>Boka personal till ditt event</Text>
      </View>

      <ScrollView
        style={styles.card}
        contentContainerStyle={styles.cardContent}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <Text style={styles.sectionLabel}>Dina kontaktuppgifter</Text>
        <Input
          label="Namn"
          placeholder="Anna Andersson"
          value={contactName}
          onChangeText={setContactName}
          error={errors.contactName}
          autoCapitalize="words"
        />
        <Input
          label="E-post"
          placeholder="din@email.com"
          keyboardType="email-address"
          value={contactEmail}
          onChangeText={setContactEmail}
          error={errors.contactEmail}
          autoCapitalize="none"
        />
        <Input
          label="Telefon (valfritt)"
          placeholder="070-123 45 67"
          keyboardType="phone-pad"
          value={contactPhone}
          onChangeText={setContactPhone}
        />

        <View style={styles.divider} />

        <Text style={styles.sectionLabel}>Typ av event</Text>
        <View style={styles.pillRow}>
          {EVENT_TYPES.map(type => (
            <TouchableOpacity
              key={type}
              style={[styles.pill, eventType === type && styles.pillActive]}
              onPress={() => setEventType(type)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, eventType === type && styles.pillTextActive]}>
                {type}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {errors.eventType && <Text style={styles.errorText}>{errors.eventType}</Text>}

        <DateInput label="Datum" value={date} onChange={setDate} error={errors.date} />
        <TimeInput label="Tid" value={time} onChange={setTime} optional />

        <Input
          label="Plats / Adress"
          placeholder="Storgatan 1, Stockholm"
          value={location}
          onChangeText={setLocation}
          error={errors.location}
          autoCapitalize="words"
        />

        <View style={styles.staffRow}>
          <Text style={styles.fieldLabel}>Antal personal</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => setStaffCount(v => Math.max(1, v - 1))}
            >
              <Text style={styles.stepBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.stepValue}>{staffCount}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => setStaffCount(v => v + 1)}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.sectionLabel, { marginTop: 8 }]}>Roller som behövs</Text>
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
        {errors.roles && <Text style={styles.errorText}>{errors.roles}</Text>}

        <Input
          label="Övrig information (valfritt)"
          placeholder="Berätta mer om eventet, specifika önskemål..."
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
        />

        {errors.submit && (
          <View style={styles.errorBox}>
            <Text style={styles.errorBoxText}>{errors.submit}</Text>
          </View>
        )}

        <Button title="Skicka förfrågan" onPress={handleSubmit} loading={loading} style={styles.btn} />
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
    paddingBottom: 24,
    gap: 12,
  },
  tagline: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 14,
    textAlign: 'center',
  },

  card: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  cardContent: { padding: 24, paddingBottom: 48 },

  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  fieldLabel: { fontSize: 14, fontWeight: '500', color: Colors.textSecondary },

  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 20 },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  pillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pillText: { fontSize: 14, color: Colors.textSecondary, fontWeight: '500' },
  pillTextActive: { color: '#fff' },

  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 20, color: Colors.primary, fontWeight: '600', lineHeight: 22 },
  stepValue: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, minWidth: 24, textAlign: 'center' },

  btn: { marginTop: 8 },
  errorText: { fontSize: 12, color: Colors.error, marginBottom: 10, marginTop: -8 },
  errorBox: {
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    padding: 14,
    marginBottom: 14,
  },
  errorBoxText: { fontSize: 14, color: Colors.error },

  successContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  successIcon: { fontSize: 56, color: '#4ade80', marginBottom: 16 },
  successTitle: { fontSize: 24, fontWeight: '800', color: '#fff', marginBottom: 8 },
  successText: { fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 22 },
});
