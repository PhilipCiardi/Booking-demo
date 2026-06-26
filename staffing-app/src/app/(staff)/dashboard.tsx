import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { notifyAllAdmins, notifyUser } from '../../lib/notifications';
import { supabase } from '../../lib/supabase';
import { Assignment } from '../../types';

export default function StaffDashboard() {
  const { profile, session } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [responding, setResponding] = useState<string | null>(null);
  const [hasAvailability, setHasAvailability] = useState(true);

  async function fetchAvailable() {
    if (!session?.user.id) return;
    const [{ data: allAssignments }, { data: myApplications }, { data: myAvailability }, { data: myDetails }] = await Promise.all([
      supabase.from('assignments').select('*').eq('status', 'open').order('date', { ascending: true }),
      supabase.from('assignment_applications').select('assignment_id').eq('staff_id', session.user.id),
      supabase.from('staff_availability').select('date').eq('staff_id', session.user.id),
      supabase.from('staff_details').select('roles').eq('id', session.user.id).single(),
    ]);

    const respondedIds = new Set(myApplications?.map(a => a.assignment_id) ?? []);
    const availableDates = new Set((myAvailability ?? []).map(a => a.date));
    const myRoles = myDetails?.roles ?? [];

    setHasAvailability(availableDates.size > 0);

    const matched = (allAssignments as Assignment[] ?? []).filter(a => {
      if (respondedIds.has(a.id)) return false;
      if (!availableDates.has(a.date)) return false;
      if (myRoles.length > 0 && !myRoles.includes(a.role)) return false;
      return true;
    });

    setAssignments(matched);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchAvailable(); }, [session?.user.id]);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchAvailable(); }, []);

  async function respond(assignmentId: string, answer: 'accepted' | 'rejected') {
    if (!session?.user.id) return;
    setResponding(assignmentId);
    const { error } = await supabase.from('assignment_applications').insert({
      assignment_id: assignmentId,
      staff_id: session.user.id,
      status: answer,
    });

    if (error) {
      setResponding(null);
      Alert.alert('Fel', error.message);
      return;
    }

    if (answer === 'accepted') {
      const assignment = assignments.find(a => a.id === assignmentId);
      const staffName = profile?.full_name ?? 'Personal';
      notifyAllAdmins(
        'Personal har tackat ja!',
        `${staffName} har accepterat "${assignment?.title ?? 'uppdrag'}"`,
      );
      notifyUser(
        session.user.id,
        'Bokning bekräftad!',
        `Du är bokad för "${assignment?.title ?? 'uppdraget'}" den ${assignment?.date ?? ''}`,
      );
    }

    setAssignments(prev => prev.filter(a => a.id !== assignmentId));
    setResponding(null);
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        <ImageBackground
          source={require('../../../assets/images/hero-bg.jpg')}
          style={styles.heroCard}
          imageStyle={styles.heroBgImage}
        >
          <LinearGradient
            colors={['rgba(10,22,40,0.90)', 'rgba(14,34,64,0.75)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroBubble1} />
          <View style={styles.heroBubble2} />
          <Text style={styles.heroLabel}>Välkommen tillbaka</Text>
          <Text style={styles.heroName}>{profile?.full_name}</Text>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>✦ PERSONAL</Text>
          </View>
        </ImageBackground>

        {!loading && !hasAvailability && (
          <View style={styles.availabilityNotice}>
            <Text style={styles.availabilityNoticeTitle}>📅 Markera din tillgänglighet</Text>
            <Text style={styles.availabilityNoticeText}>
              Du ser bara uppdrag på dagar du markerat som tillgänglig i kalendern.
            </Text>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Tillgängliga uppdrag</Text>
          {assignments.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{assignments.length}</Text>
            </View>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
        ) : assignments.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>✨</Text>
            <Text style={styles.emptyTitle}>Inga matchande uppdrag just nu</Text>
            <Text style={styles.emptyText}>
              {hasAvailability
                ? 'Dra ner för att uppdatera, eller markera fler dagar som tillgängliga'
                : 'Dra ner för att uppdatera'}
            </Text>
          </View>
        ) : (
          assignments.map(a => (
            <View key={a.id} style={styles.card}>
              <View style={styles.cardAccentBar} />
              <Text style={styles.cardTitle}>{a.title}</Text>
              <View style={styles.metaGrid}>
                <MetaPill icon="📅" text={a.date} />
                <MetaPill icon="🕐" text={a.end_time ? `${a.start_time} – ${a.end_time}` : a.start_time} />
                <MetaPill icon="📍" text={a.location} />
                <MetaPill icon="🎭" text={a.role} />
              </View>
              {a.description && <Text style={styles.cardDesc} numberOfLines={2}>{a.description}</Text>}
              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnNo]}
                  onPress={() => respond(a.id, 'rejected')}
                  disabled={responding === a.id}
                  activeOpacity={0.8}
                >
                  <Text style={styles.btnNoText}>✕  Nej</Text>
                </TouchableOpacity>
                <LinearGradient
                  colors={[Colors.accent, '#E8C078', Colors.accentDark]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.btn, styles.btnYes]}
                >
                  <TouchableOpacity
                    style={styles.btnInner}
                    onPress={() => respond(a.id, 'accepted')}
                    disabled={responding === a.id}
                    activeOpacity={0.8}
                  >
                    {responding === a.id
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Text style={styles.btnYesText}>✓  Ja, jag kan!</Text>
                    }
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function MetaPill({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.metaPill}>
      <Text style={styles.metaText}>{icon} {text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  container: { padding: 20, paddingBottom: 40 },
  heroCard: { borderRadius: 22, padding: 24, marginBottom: 24, overflow: 'hidden', backgroundColor: Colors.primary },
  heroBgImage: { opacity: 0.35 },
  heroBubble1: {
    position: 'absolute', right: -40, top: -40,
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: 'rgba(201,169,110,0.08)',
  },
  heroBubble2: {
    position: 'absolute', right: 50, bottom: -25,
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: 'rgba(201,169,110,0.05)',
  },
  heroLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
  heroName: { color: '#fff', fontSize: 28, fontWeight: '900', marginTop: 4, letterSpacing: -0.5 },
  heroBadge: {
    marginTop: 14,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(201,169,110,0.15)',
    borderWidth: 1,
    borderColor: Colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  heroBadgeText: { color: Colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  availabilityNotice: {
    backgroundColor: Colors.accentLight,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  availabilityNoticeTitle: { fontSize: 14, fontWeight: '700', color: Colors.accentDark, marginBottom: 4 },
  availabilityNoticeText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  countBadge: { backgroundColor: Colors.accent, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 },
  countText: { color: Colors.primary, fontSize: 12, fontWeight: '800' },
  emptyBox: { backgroundColor: Colors.card, borderRadius: 16, padding: 36, alignItems: 'center', gap: 8 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 12, color: Colors.textMuted },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
    shadowColor: Colors.primary,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    overflow: 'hidden',
  },
  cardAccentBar: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: 2,
    backgroundColor: Colors.accentLight,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: Colors.textPrimary, marginBottom: 12 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  metaPill: { backgroundColor: Colors.background, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: Colors.border },
  metaText: { fontSize: 12, color: Colors.textSecondary },
  cardDesc: { fontSize: 13, color: Colors.textMuted, marginBottom: 4 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, height: 48, borderRadius: 12, overflow: 'hidden' },
  btnInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  btnNo: { backgroundColor: Colors.background, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  btnNoText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  btnYes: {},
  btnYesText: { fontSize: 14, fontWeight: '800', color: Colors.primary },
});
