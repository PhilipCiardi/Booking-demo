import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/ui/Button';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { Assignment, CustomerRequest } from '../../types';

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  pending:  { label: 'Ny förfrågan', color: Colors.warning, bg: Colors.warningBg },
  approved: { label: 'Bekräftad',    color: Colors.success, bg: Colors.successBg },
  rejected: { label: 'Avvisad',      color: Colors.error,   bg: Colors.errorBg },
};

type RequestWithAssignment = CustomerRequest & { assignment: Assignment | null };

export default function CustomerDashboard() {
  const { profile, session } = useAuth();
  const [requests, setRequests] = useState<RequestWithAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<RequestWithAssignment | null>(null);

  async function fetchRequests() {
    if (!session?.user.id) return;

    const { data: reqs } = await supabase
      .from('customer_requests')
      .select('*')
      .eq('customer_id', session.user.id)
      .order('created_at', { ascending: false });

    const assignmentIds = (reqs ?? [])
      .map(r => r.assignment_id)
      .filter((id): id is string => !!id);

    let assignmentsMap = new Map<string, Assignment>();
    if (assignmentIds.length > 0) {
      const { data: assignments } = await supabase
        .from('assignments')
        .select('*')
        .in('id', assignmentIds);
      assignmentsMap = new Map((assignments as Assignment[] ?? []).map(a => [a.id, a]));
    }

    const enriched = (reqs as CustomerRequest[] ?? []).map(r => ({
      ...r,
      assignment: r.assignment_id ? assignmentsMap.get(r.assignment_id) ?? null : null,
    }));

    setRequests(enriched);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchRequests(); }, [session?.user.id]);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchRequests(); }, []);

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
          <Text style={styles.heroLabel}>Inloggad som</Text>
          <Text style={styles.heroName}>{profile?.full_name}</Text>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>✦ KUND</Text>
          </View>
        </ImageBackground>

        <Button title="Boka nytt event" onPress={() => router.push('/boka' as any)} style={styles.bookBtn} />

        <Text style={styles.sectionTitle}>Mina bokningar</Text>

        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
        ) : requests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>📅</Text>
            <Text style={styles.emptyTitle}>Inga bokningar än</Text>
            <Text style={styles.emptyText}>Boka ditt första event ovan</Text>
          </View>
        ) : (
          requests.map(req => {
            const status = STATUS_LABELS[req.status] ?? STATUS_LABELS.pending;
            return (
              <TouchableOpacity
                key={req.id}
                style={styles.card}
                onPress={() => setSelected(req)}
                activeOpacity={0.8}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{req.event_type}</Text>
                  <View style={[styles.badge, { backgroundColor: status.bg }]}>
                    <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
                  </View>
                </View>
                <View style={styles.metaGrid}>
                  <MetaPill icon="📅" text={req.event_date} />
                  {req.location && <MetaPill icon="📍" text={req.location} />}
                  <MetaPill icon="👥" text={`${req.staff_count} pers.`} />
                </View>
                {req.assignment && (
                  <Text style={styles.assignmentNote}>
                    {req.assignment.status === 'open'
                      ? '🔍 Vi söker personal till ditt event'
                      : req.assignment.status === 'closed'
                        ? '✓ Personal bekräftad'
                        : 'Inställt'}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Detail modal */}
      <Modal
        visible={!!selected}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelected(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{selected?.event_type}</Text>
            <TouchableOpacity onPress={() => setSelected(null)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {selected && (
              <>
                <View style={[styles.badge, { backgroundColor: (STATUS_LABELS[selected.status] ?? STATUS_LABELS.pending).bg, alignSelf: 'flex-start', marginBottom: 16 }]}>
                  <Text style={[styles.badgeText, { color: (STATUS_LABELS[selected.status] ?? STATUS_LABELS.pending).color }]}>
                    {(STATUS_LABELS[selected.status] ?? STATUS_LABELS.pending).label}
                  </Text>
                </View>

                <View style={styles.summaryCard}>
                  <Row label="Datum" value={selected.event_date} />
                  {selected.event_time && <Row label="Tid" value={selected.event_time} />}
                  {selected.location && <Row label="Plats" value={selected.location} />}
                  <Row label="Personal" value={`${selected.staff_count} pers.`} />
                  <Row label="Roller" value={selected.roles_needed.join(', ')} />
                  {selected.description && <Row label="Info" value={selected.description} />}
                </View>

                {selected.status === 'rejected' && (
                  <View style={styles.infoBox}>
                    <Text style={styles.infoBoxText}>
                      Tyvärr kunde vi inte ta oss an denna förfrågan. Hör av dig om du vill boka om.
                    </Text>
                  </View>
                )}

                {selected.assignment && (
                  <View style={styles.assignmentCard}>
                    <Text style={styles.assignmentTitle}>Ditt uppdrag</Text>
                    <Row label="Datum" value={selected.assignment.date} />
                    <Row label="Tid" value={selected.assignment.end_time ? `${selected.assignment.start_time} – ${selected.assignment.end_time}` : selected.assignment.start_time} />
                    <Row label="Status" value={selected.assignment.status === 'open' ? 'Söker personal' : selected.assignment.status === 'closed' ? 'Bekräftat' : 'Inställt'} />
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  heroCard: { borderRadius: 22, padding: 24, marginBottom: 18, overflow: 'hidden', backgroundColor: Colors.primary },
  heroBgImage: { opacity: 0.35 },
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

  bookBtn: { marginBottom: 28 },

  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 },

  emptyBox: { backgroundColor: Colors.card, borderRadius: 16, padding: 32, alignItems: 'center', gap: 6 },
  emptyIcon: { fontSize: 36 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 12, color: Colors.textMuted },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1, marginRight: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaPill: { backgroundColor: Colors.background, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: Colors.border },
  metaText: { fontSize: 11, color: Colors.textSecondary },
  assignmentNote: { fontSize: 12, color: Colors.accentDark, fontWeight: '600', marginTop: 10 },

  // Modal
  modalSafe: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary, flex: 1, marginRight: 12 },
  closeBtn: { padding: 4 },
  closeBtnText: { fontSize: 18, color: Colors.textMuted },
  modalBody: { padding: 20, paddingBottom: 48 },

  summaryCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  rowLabel: { fontSize: 13, color: Colors.textMuted },
  rowValue: { fontSize: 13, fontWeight: '500', color: Colors.textPrimary, flex: 1, textAlign: 'right' },

  infoBox: {
    backgroundColor: Colors.errorBg,
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
  },
  infoBoxText: { fontSize: 13, color: Colors.error, lineHeight: 19 },

  assignmentCard: {
    backgroundColor: Colors.accentLight,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.accent,
    gap: 4,
  },
  assignmentTitle: { fontSize: 13, fontWeight: '700', color: Colors.accentDark, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
});
