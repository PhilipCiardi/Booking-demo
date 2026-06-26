import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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
import { supabase } from '../../lib/supabase';

interface ClosedAssignment {
  id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string | null;
  location: string;
  role: string;
  staff_needed: number;
  acceptedCount: number;
  avgRating: number | null;
}

interface AssignmentDetail {
  id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string | null;
  location: string;
  role: string;
  staff: {
    id: string;
    full_name: string;
    rating: number | null;
    note: string | null;
  }[];
}

export default function AdminHistoryScreen() {
  const [assignments, setAssignments] = useState<ClosedAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<AssignmentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState('');

  async function fetchHistory() {
    const [{ data: closed }, { data: applications }, { data: ratings }] = await Promise.all([
      supabase
        .from('assignments')
        .select('id, title, date, start_time, end_time, location, role, staff_needed')
        .eq('status', 'closed')
        .order('date', { ascending: false }),
      supabase
        .from('assignment_applications')
        .select('assignment_id, staff_id')
        .eq('status', 'accepted'),
      supabase
        .from('staff_ratings')
        .select('assignment_id, staff_id, rating'),
    ]);

    const appMap: Record<string, number> = {};
    (applications ?? []).forEach(a => {
      appMap[a.assignment_id] = (appMap[a.assignment_id] ?? 0) + 1;
    });

    const ratingMap: Record<string, number[]> = {};
    (ratings ?? []).forEach(r => {
      if (!ratingMap[r.assignment_id]) ratingMap[r.assignment_id] = [];
      ratingMap[r.assignment_id].push(r.rating);
    });

    const enriched = (closed ?? []).map(a => ({
      ...a,
      acceptedCount: appMap[a.id] ?? 0,
      avgRating: ratingMap[a.id]?.length
        ? Math.round((ratingMap[a.id].reduce((s, v) => s + v, 0) / ratingMap[a.id].length) * 10) / 10
        : null,
    }));

    setAssignments(enriched as ClosedAssignment[]);
    setLoading(false);
    setRefreshing(false);
  }

  async function openDetail(assignmentId: string, title: string, date: string, start_time: string, end_time: string | null, location: string, role: string) {
    setDetailLoading(true);
    setSelected({ id: assignmentId, title, date, start_time, end_time, location, role, staff: [] });

    const [{ data: apps }, { data: ratings }] = await Promise.all([
      supabase
        .from('assignment_applications')
        .select('staff_id, profiles(full_name)')
        .eq('assignment_id', assignmentId)
        .eq('status', 'accepted'),
      supabase
        .from('staff_ratings')
        .select('staff_id, rating, note')
        .eq('assignment_id', assignmentId),
    ]);

    const ratingMap = new Map((ratings ?? []).map(r => [r.staff_id, r]));
    const staffList = (apps as any[] ?? []).map(app => ({
      id: app.staff_id,
      full_name: app.profiles?.full_name ?? 'Okänd',
      rating: ratingMap.get(app.staff_id)?.rating ?? null,
      note: ratingMap.get(app.staff_id)?.note ?? null,
    }));

    setSelected({ id: assignmentId, title, date, start_time, end_time, location, role, staff: staffList });
    setDetailLoading(false);
  }

  useEffect(() => { fetchHistory(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchHistory(); }, []);

  const totalStaff = assignments.reduce((s, a) => s + a.acceptedCount, 0);
  const ratedAssignments = assignments.filter(a => a.avgRating !== null).length;

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(a =>
      `${a.title} ${a.location} ${a.role}`.toLowerCase().includes(q)
    );
  }, [assignments, search]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.accent} /></View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{assignments.length}</Text>
            <Text style={styles.statLabel}>Avslutade uppdrag</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: Colors.accent }]}>{totalStaff}</Text>
            <Text style={styles.statLabel}>Totalt personal</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: Colors.success }]}>{ratedAssignments}</Text>
            <Text style={styles.statLabel}>Betygsatta</Text>
          </View>
        </View>

        {assignments.length > 0 && (
          <TextInput
            style={styles.searchInput}
            placeholder="Sök på titel, plats eller roll..."
            placeholderTextColor={Colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
        )}

        {assignments.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>📂</Text>
            <Text style={styles.emptyTitle}>Ingen historik ännu</Text>
            <Text style={styles.emptyText}>Stängda uppdrag visas här</Text>
          </View>
        ) : filteredAssignments.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>🔍</Text>
            <Text style={styles.emptyTitle}>Inga träffar</Text>
            <Text style={styles.emptyText}>Prova en annan sökning</Text>
          </View>
        ) : (
          filteredAssignments.map(a => (
            <TouchableOpacity
              key={a.id}
              style={styles.card}
              onPress={() => openDetail(a.id, a.title, a.date, a.start_time, a.end_time, a.location, a.role)}
              activeOpacity={0.8}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle} numberOfLines={1}>{a.title}</Text>
                {a.avgRating !== null && (
                  <StarRating value={Math.round(a.avgRating)} size={14} />
                )}
              </View>

              <View style={styles.metaGrid}>
                <MetaPill icon="📅" text={a.date} />
                <MetaPill icon="📍" text={a.location} />
                <MetaPill icon="🎭" text={a.role} />
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.staffCount}>
                  <Text style={styles.staffCountNum}>{a.acceptedCount}</Text>
                  <Text style={styles.staffCountLabel}> / {a.staff_needed} pers. tackade ja</Text>
                </View>
                {a.avgRating !== null && (
                  <Text style={styles.avgRatingText}>{a.avgRating.toFixed(1)} snittbetyg</Text>
                )}
              </View>
            </TouchableOpacity>
          ))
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
            <Text style={styles.modalTitle} numberOfLines={1}>{selected?.title}</Text>
            <TouchableOpacity onPress={() => setSelected(null)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {selected && (
              <>
                <View style={styles.summaryCard}>
                  <Row label="Datum" value={selected.date} />
                  <Row label="Tid" value={selected.end_time ? `${selected.start_time} – ${selected.end_time}` : selected.start_time} />
                  <Row label="Plats" value={selected.location} />
                  <Row label="Roll" value={selected.role} />
                </View>

                <Text style={styles.sectionLabel}>Medverkande personal</Text>

                {detailLoading ? (
                  <ActivityIndicator color={Colors.accent} style={{ marginTop: 16 }} />
                ) : selected.staff.length === 0 ? (
                  <Text style={styles.noStaff}>Ingen accepterade detta uppdrag.</Text>
                ) : (
                  selected.staff.map(s => (
                    <View key={s.id} style={styles.staffCard}>
                      <View style={styles.staffHeader}>
                        <View style={styles.staffAvatar}>
                          <Text style={styles.staffAvatarText}>
                            {s.full_name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.staffName}>{s.full_name}</Text>
                          {s.rating !== null ? (
                            <View style={styles.staffRatingRow}>
                              <StarRating value={s.rating} size={16} />
                              <Text style={styles.staffRatingNum}>{s.rating}/5</Text>
                            </View>
                          ) : (
                            <Text style={styles.notRated}>Ej betygsatt</Text>
                          )}
                        </View>
                      </View>
                      {s.note && (
                        <Text style={styles.staffNote}>{s.note}</Text>
                      )}
                    </View>
                  ))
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
  safe: { flex: 1, backgroundColor: 'transparent' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, paddingBottom: 40 },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { fontSize: 9, color: Colors.textMuted, marginTop: 2, fontWeight: '600', textAlign: 'center' },

  searchInput: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 16,
  },
  emptyBox: { marginTop: 80, alignItems: 'center', gap: 8, backgroundColor: Colors.card, borderRadius: 16, padding: 32 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 13, color: Colors.textMuted },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1, marginRight: 8 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  metaPill: {
    backgroundColor: Colors.background,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metaText: { fontSize: 11, color: Colors.textSecondary },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.border },
  staffCount: { flexDirection: 'row', alignItems: 'baseline' },
  staffCountNum: { fontSize: 15, fontWeight: '800', color: Colors.accent },
  staffCountLabel: { fontSize: 12, color: Colors.textMuted },
  avgRatingText: { fontSize: 12, color: Colors.textMuted, fontWeight: '600' },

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
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  rowLabel: { fontSize: 13, color: Colors.textMuted },
  rowValue: { fontSize: 13, fontWeight: '500', color: Colors.textPrimary },

  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  noStaff: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 16 },

  staffCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  staffHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  staffAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffAvatarText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  staffName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: 4 },
  staffRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  staffRatingNum: { fontSize: 12, color: Colors.textMuted, fontWeight: '600' },
  notRated: { fontSize: 11, color: Colors.textMuted },
  staffNote: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    backgroundColor: Colors.background,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
