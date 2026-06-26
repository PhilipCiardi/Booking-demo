import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StarRating } from '../../components/ui/StarRating';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { notifyUser } from '../../lib/notifications';
import { supabase } from '../../lib/supabase';
import { Assignment } from '../../types';

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  open:      { label: 'Öppen',    color: Colors.info,    bg: Colors.infoBg },
  closed:    { label: 'Stängd',   color: Colors.success, bg: Colors.successBg },
  cancelled: { label: 'Inställd', color: Colors.error,   bg: Colors.errorBg },
};

interface AcceptedStaff {
  staff_id: string;
  profiles: { full_name: string } | null;
}

interface RatingState {
  stars: number;
  note: string;
  saved: boolean;
  saving: boolean;
}

export default function AdminDashboard() {
  const { profile, session, signOut } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [approvedStaff, setApprovedStaff] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selected, setSelected] = useState<Assignment | null>(null);
  const [acceptedStaff, setAcceptedStaff] = useState<AcceptedStaff[]>([]);
  const [ratingState, setRatingState] = useState<Record<string, RatingState>>({});
  const [closing, setClosing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  async function fetchData() {
    const [
      { data: assignmentData },
      { count: pending },
      { count: staffCount },
    ] = await Promise.all([
      supabase.from('assignments').select('*').order('date', { ascending: true }),
      supabase.from('customer_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('staff_details').select('*', { count: 'exact', head: true }).eq('approval_status', 'approved'),
    ]);
    setAssignments((assignmentData as Assignment[]) ?? []);
    setPendingRequests(pending ?? 0);
    setApprovedStaff(staffCount ?? 0);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchData(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchData(); }, []);

  async function openAssignment(a: Assignment) {
    setSelected(a);
    setModalLoading(true);
    setAcceptedStaff([]);
    setRatingState({});
    setActionError(null);

    const [{ data: apps }, { data: ratings }] = await Promise.all([
      supabase
        .from('assignment_applications')
        .select('staff_id, profiles(full_name)')
        .eq('assignment_id', a.id)
        .eq('status', 'accepted'),
      supabase
        .from('staff_ratings')
        .select('staff_id, rating, note')
        .eq('assignment_id', a.id),
    ]);

    setAcceptedStaff((apps as unknown as AcceptedStaff[]) ?? []);

    const state: Record<string, RatingState> = {};
    (apps as unknown as AcceptedStaff[] ?? []).forEach(app => {
      const existing = ratings?.find(r => r.staff_id === app.staff_id);
      state[app.staff_id] = {
        stars: existing?.rating ?? 0,
        note: existing?.note ?? '',
        saved: !!existing,
        saving: false,
      };
    });
    setRatingState(state);
    setModalLoading(false);
  }

  async function closeAssignment() {
    if (!selected) return;
    setClosing(true);
    setActionError(null);

    const { error } = await supabase
      .from('assignments')
      .update({ status: 'closed' })
      .eq('id', selected.id);

    setClosing(false);

    if (error) { setActionError(error.message); return; }

    setAssignments(prev =>
      prev.map(a => a.id === selected.id ? { ...a, status: 'closed' } : a)
    );
    setSelected(prev => prev ? { ...prev, status: 'closed' } : prev);
  }

  async function cancelAssignment() {
    if (!selected) return;
    setCancelling(true);
    setActionError(null);

    const { error } = await supabase
      .from('assignments')
      .update({ status: 'cancelled' })
      .eq('id', selected.id);

    setCancelling(false);

    if (error) { setActionError(error.message); return; }

    setAssignments(prev =>
      prev.map(a => a.id === selected.id ? { ...a, status: 'cancelled' } : a)
    );
    setSelected(prev => prev ? { ...prev, status: 'cancelled' } : prev);

    acceptedStaff.forEach(app => {
      notifyUser(
        app.staff_id,
        'Uppdrag inställt',
        `"${selected.title}" den ${selected.date} har ställts in.`,
      );
    });
  }

  function confirmCancelAssignment() {
    if (!selected) return;
    Alert.alert(
      'Ställ in uppdrag?',
      `"${selected.title}" markeras som inställt${acceptedStaff.length ? ` och ${acceptedStaff.length} personal meddelas` : ''}. Detta går inte att ångra.`,
      [
        { text: 'Avbryt', style: 'cancel' },
        { text: 'Ställ in', style: 'destructive', onPress: cancelAssignment },
      ],
    );
  }

  async function saveRating(staffId: string) {
    if (!selected || !session?.user.id) return;
    const rs = ratingState[staffId];
    if (!rs || rs.stars === 0) return;

    setRatingState(prev => ({ ...prev, [staffId]: { ...prev[staffId], saving: true } }));
    setActionError(null);

    const { error } = await supabase.from('staff_ratings').upsert({
      staff_id: staffId,
      assignment_id: selected.id,
      rated_by: session.user.id,
      rating: rs.stars,
      note: rs.note.trim() || null,
    });

    if (error) {
      setRatingState(prev => ({ ...prev, [staffId]: { ...prev[staffId], saving: false } }));
      setActionError(error.message);
      return;
    }

    setRatingState(prev => ({
      ...prev,
      [staffId]: { ...prev[staffId], saving: false, saved: true },
    }));
  }

  const openCount = assignments.filter(a => a.status === 'open').length;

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
          <Text style={styles.heroLabel}>Inloggad som</Text>
          <Text style={styles.heroName}>{profile?.full_name}</Text>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>✦ ADMIN</Text>
          </View>
        </ImageBackground>

        <View style={styles.statsRow}>
          <StatCard value={assignments.length} label="Uppdrag" />
          <StatCard value={openCount} label="Öppna" color={Colors.accent} />
          <StatCard value={assignments.length - openCount} label="Stängda" color={Colors.success} />
        </View>
        <View style={styles.statsRow}>
          <StatCard value={pendingRequests} label="Nya förfr." color={pendingRequests > 0 ? Colors.warning : undefined} />
          <StatCard value={approvedStaff} label="Akt. personal" color={Colors.info} />
        </View>

        <Text style={styles.sectionTitle}>Alla uppdrag</Text>

        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
        ) : assignments.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>Inga uppdrag skapade</Text>
            <Text style={styles.emptyText}>Gå till Förfrågningar för att skapa uppdrag</Text>
          </View>
        ) : (
          assignments.map(a => {
            const status = STATUS_LABELS[a.status] ?? STATUS_LABELS.open;
            const accentColor = a.status === 'open' ? Colors.accent : a.status === 'closed' ? Colors.success : Colors.error;
            return (
              <TouchableOpacity
                key={a.id}
                style={[styles.card, { borderLeftColor: accentColor }]}
                onPress={() => openAssignment(a)}
                activeOpacity={0.8}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{a.title}</Text>
                  <View style={[styles.badge, { backgroundColor: status.bg }]}>
                    <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
                  </View>
                </View>
                <View style={styles.metaGrid}>
                  <MetaPill icon="📅" text={a.date} />
                  <MetaPill icon="🕐" text={a.end_time ? `${a.start_time}–${a.end_time}` : a.start_time} />
                  <MetaPill icon="📍" text={a.location} />
                  <MetaPill icon="🎭" text={a.role} />
                  <MetaPill icon="👥" text={`${a.staff_needed} pers.`} />
                </View>
                {a.description && <Text style={styles.cardDesc} numberOfLines={1}>{a.description}</Text>}
              </TouchableOpacity>
            );
          })
        )}

        <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
          <Text style={styles.signOutText}>Logga ut</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Assignment detail modal */}
      <Modal
        visible={!!selected}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelected(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>{selected?.title}</Text>
              <TouchableOpacity onPress={() => setSelected(null)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              {/* Assignment meta */}
              {selected && (
                <View style={styles.summaryCard}>
                  <Row label="Datum" value={selected.date} />
                  <Row label="Tid" value={selected.end_time ? `${selected.start_time} – ${selected.end_time}` : selected.start_time} />
                  <Row label="Plats" value={selected.location} />
                  <Row label="Roll" value={selected.role} />
                  <Row label="Personal" value={`${selected.staff_needed} pers.`} />
                  {selected.description && <Row label="Info" value={selected.description} />}
                </View>
              )}

              {actionError && (
                <View style={styles.actionErrorBox}>
                  <Text style={styles.actionErrorText}>{actionError}</Text>
                </View>
              )}

              {/* Close / cancel assignment */}
              {selected?.status === 'open' && (
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.closeAssignmentBtn, { flex: 1 }]}
                    onPress={closeAssignment}
                    disabled={closing || cancelling}
                    activeOpacity={0.8}
                  >
                    {closing
                      ? <ActivityIndicator color={Colors.accent} />
                      : <Text style={styles.closeAssignmentText}>Stäng uppdrag</Text>}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.cancelAssignmentBtn, { flex: 1 }]}
                    onPress={confirmCancelAssignment}
                    disabled={closing || cancelling}
                    activeOpacity={0.8}
                  >
                    {cancelling
                      ? <ActivityIndicator color={Colors.error} />
                      : <Text style={styles.cancelAssignmentText}>Ställ in</Text>}
                  </TouchableOpacity>
                </View>
              )}

              {selected?.status === 'cancelled' && (
                <View style={styles.cancelledNotice}>
                  <Text style={styles.cancelledNoticeText}>
                    Detta uppdrag är inställt. {acceptedStaff.length > 0 ? `${acceptedStaff.length} personal meddelades.` : ''}
                  </Text>
                </View>
              )}

              {/* Rating section */}
              {selected?.status === 'closed' && (
                <View style={styles.ratingSection}>
                  <Text style={styles.ratingSectionTitle}>Betygsätt personal</Text>

                  {modalLoading ? (
                    <ActivityIndicator color={Colors.accent} style={{ marginTop: 16 }} />
                  ) : acceptedStaff.length === 0 ? (
                    <Text style={styles.noStaffText}>Ingen personal accepterade detta uppdrag.</Text>
                  ) : (
                    acceptedStaff.map(app => {
                      const rs = ratingState[app.staff_id];
                      if (!rs) return null;
                      return (
                        <View key={app.staff_id} style={styles.ratingCard}>
                          <Text style={styles.ratingName}>{app.profiles?.full_name ?? 'Okänd'}</Text>

                          <StarRating
                            value={rs.stars}
                            onChange={stars =>
                              setRatingState(prev => ({
                                ...prev,
                                [app.staff_id]: { ...prev[app.staff_id], stars, saved: false },
                              }))
                            }
                            size={30}
                          />

                          <TextInput
                            style={styles.ratingNote}
                            placeholder="Kommentar (valfritt)..."
                            placeholderTextColor={Colors.textMuted}
                            value={rs.note}
                            onChangeText={note =>
                              setRatingState(prev => ({
                                ...prev,
                                [app.staff_id]: { ...prev[app.staff_id], note, saved: false },
                              }))
                            }
                            multiline
                          />

                          <TouchableOpacity
                            style={[
                              styles.saveRatingBtn,
                              rs.saved && styles.saveRatingBtnSaved,
                              rs.stars === 0 && styles.saveRatingBtnDisabled,
                            ]}
                            onPress={() => saveRating(app.staff_id)}
                            disabled={rs.saving || rs.saved || rs.stars === 0}
                            activeOpacity={0.8}
                          >
                            {rs.saving
                              ? <ActivityIndicator color="#fff" size="small" />
                              : <Text style={styles.saveRatingText}>
                                  {rs.saved ? '✓ Sparat' : 'Spara betyg'}
                                </Text>
                            }
                          </TouchableOpacity>
                        </View>
                      );
                    })
                  )}
                </View>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

function StatCard({ value, label, color }: { value: number; label: string; color?: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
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
  safe: { flex: 1, backgroundColor: 'transparent' },
  container: { padding: 20, paddingBottom: 40 },
  heroCard: { borderRadius: 22, padding: 24, marginBottom: 18, overflow: 'hidden', backgroundColor: Colors.primary },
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
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  statValue: { fontSize: 30, fontWeight: '900', color: Colors.textPrimary },
  statLabel: { fontSize: 10, color: Colors.textMuted, marginTop: 3, fontWeight: '600', textAlign: 'center' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12, marginTop: 12 },
  emptyBox: { backgroundColor: Colors.card, borderRadius: 16, padding: 32, alignItems: 'center', gap: 6 },
  emptyIcon: { fontSize: 36 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 12, color: Colors.textMuted, textAlign: 'center' },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
    shadowColor: Colors.primary,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1, marginRight: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaPill: { backgroundColor: Colors.background, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: Colors.border },
  metaText: { fontSize: 11, color: Colors.textSecondary },
  cardDesc: { fontSize: 12, color: Colors.textMuted, marginTop: 8 },
  signOutBtn: { marginTop: 32, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24 },
  signOutText: { color: Colors.error, fontSize: 14, fontWeight: '500' },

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

  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  closeAssignmentBtn: {
    borderWidth: 1.5,
    borderColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  closeAssignmentText: { color: Colors.accent, fontWeight: '700', fontSize: 15 },
  cancelAssignmentBtn: {
    borderWidth: 1.5,
    borderColor: Colors.error,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelAssignmentText: { color: Colors.error, fontWeight: '700', fontSize: 15 },
  cancelledNotice: {
    backgroundColor: Colors.errorBg,
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
  },
  cancelledNoticeText: { color: Colors.error, fontSize: 13, fontWeight: '600' },
  actionErrorBox: {
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  actionErrorText: { fontSize: 13, color: Colors.error },

  ratingSection: { marginTop: 4 },
  ratingSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 14,
  },
  noStaffText: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 12 },
  ratingCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  ratingName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  ratingNote: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textPrimary,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  saveRatingBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveRatingBtnSaved: { backgroundColor: Colors.success },
  saveRatingBtnDisabled: { opacity: 0.4 },
  saveRatingText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
