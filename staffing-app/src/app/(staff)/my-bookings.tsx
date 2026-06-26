import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { StarRating } from '../../components/ui/StarRating';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { notifyAllAdmins } from '../../lib/notifications';
import { supabase } from '../../lib/supabase';

type ShiftLog = {
  clocked_in_at: string | null;
  clocked_out_at: string | null;
};

type Booking = {
  id: string;
  assignment_id: string;
  applied_at: string;
  assignments: {
    id: string;
    title: string;
    date: string;
    start_time: string;
    end_time: string | null;
    location: string;
    role: string;
    hourly_rate: number | null;
  };
  myRating: { rating: number; note: string | null } | null;
  shiftLog: ShiftLog | null;
};

function calcHours(start: string, end: string | null): number | null {
  if (!end) return null;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  return diff > 0 ? Math.round((diff / 60) * 10) / 10 : null;
}

const TODAY = new Date().toISOString().split('T')[0];

export default function MyBookingsScreen() {
  const { profile, session } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [clockingId, setClockingId] = useState<string | null>(null);
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  async function clockIn(assignmentId: string) {
    if (!session?.user.id) return;
    setClockingId(assignmentId);
    const { error } = await supabase.from('shift_logs').upsert({
      staff_id: session.user.id,
      assignment_id: assignmentId,
      clocked_in_at: new Date().toISOString(),
    });
    setClockingId(null);
    if (error) { Alert.alert('Fel', error.message); return; }
    setBookings(prev => prev.map(b =>
      b.assignment_id === assignmentId
        ? { ...b, shiftLog: { clocked_in_at: new Date().toISOString(), clocked_out_at: null } }
        : b
    ));
  }

  async function clockOut(assignmentId: string) {
    if (!session?.user.id) return;
    setClockingId(assignmentId);
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('shift_logs')
      .update({ clocked_out_at: now })
      .eq('staff_id', session.user.id)
      .eq('assignment_id', assignmentId);
    setClockingId(null);
    if (error) { Alert.alert('Fel', error.message); return; }
    setBookings(prev => prev.map(b =>
      b.assignment_id === assignmentId
        ? { ...b, shiftLog: { ...(b.shiftLog ?? { clocked_in_at: null }), clocked_out_at: now } }
        : b
    ));
  }

  function confirmCancel(booking: Booking) {
    Alert.alert(
      'Avboka uppdrag?',
      `Vill du ångra ditt deltagande i "${booking.assignments.title}"? Admin meddelas direkt.`,
      [
        { text: 'Avbryt', style: 'cancel' },
        { text: 'Avboka', style: 'destructive', onPress: () => cancelBooking(booking) },
      ],
    );
  }

  async function cancelBooking(booking: Booking) {
    setCancelingId(booking.id);
    const { error } = await supabase.from('assignment_applications').delete().eq('id', booking.id);
    setCancelingId(null);

    if (error) { Alert.alert('Fel', error.message); return; }

    setBookings(prev => prev.filter(b => b.id !== booking.id));
    notifyAllAdmins(
      'Personal har avbokat!',
      `${profile?.full_name ?? 'Personal'} har avbokat "${booking.assignments.title}" (${booking.assignments.date})`,
    );
  }

  async function fetchBookings() {
    if (!session?.user.id) return;

    const [{ data: apps }, { data: ratings }, { data: logs }] = await Promise.all([
      supabase
        .from('assignment_applications')
        .select('id, assignment_id, applied_at, assignments(*)')
        .eq('staff_id', session.user.id)
        .eq('status', 'accepted')
        .order('applied_at', { ascending: false }),
      supabase
        .from('staff_ratings')
        .select('assignment_id, rating, note')
        .eq('staff_id', session.user.id),
      supabase
        .from('shift_logs')
        .select('assignment_id, clocked_in_at, clocked_out_at')
        .eq('staff_id', session.user.id),
    ]);

    const ratingsMap = new Map((ratings ?? []).map(r => [r.assignment_id, r]));
    const logsMap = new Map((logs ?? []).map(l => [l.assignment_id, l]));
    const enriched = (apps as any[] ?? []).map(app => ({
      ...app,
      myRating: ratingsMap.get(app.assignment_id) ?? null,
      shiftLog: logsMap.get(app.assignment_id) ?? null,
    }));

    setBookings(enriched as Booking[]);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchBookings(); }, [session?.user.id]);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchBookings(); }, []);

  const upcoming = bookings.filter(b => b.assignments.date >= TODAY);
  const past = bookings.filter(b => b.assignments.date < TODAY);
  const shown = activeTab === 'upcoming' ? upcoming : past;

  const totalEarnings = past.reduce((sum, b) => {
    const a = b.assignments;
    const hours = calcHours(a.start_time, a.end_time);
    if (hours && a.hourly_rate) return sum + hours * a.hourly_rate;
    return sum;
  }, 0);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.accent} />
        </View>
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
            <Text style={styles.statValue}>{bookings.length}</Text>
            <Text style={styles.statLabel}>Totalt</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: Colors.accent }]}>{upcoming.length}</Text>
            <Text style={styles.statLabel}>Kommande</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: Colors.success }]}>{past.length}</Text>
            <Text style={styles.statLabel}>Avklarade</Text>
          </View>
        </View>

        {totalEarnings > 0 && (
          <View style={styles.earningsCard}>
            <Text style={styles.earningsLabel}>Totalt intjänat</Text>
            <Text style={styles.earningsValue}>{totalEarnings.toLocaleString('sv-SE')} kr</Text>
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabs}>
          <TabBtn
            label={`Kommande${upcoming.length ? ` (${upcoming.length})` : ''}`}
            active={activeTab === 'upcoming'}
            onPress={() => setActiveTab('upcoming')}
          />
          <TabBtn
            label={`Historik${past.length ? ` (${past.length})` : ''}`}
            active={activeTab === 'past'}
            onPress={() => setActiveTab('past')}
          />
        </View>

        {shown.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>{activeTab === 'upcoming' ? '📅' : '📋'}</Text>
            <Text style={styles.emptyTitle}>
              {activeTab === 'upcoming' ? 'Inga kommande pass' : 'Ingen historik än'}
            </Text>
            <Text style={styles.emptyText}>
              {activeTab === 'upcoming'
                ? 'Tacka ja till uppdrag på startsidan'
                : 'Avklarade pass visas här'}
            </Text>
          </View>
        ) : (
          shown.map(b => (
            <BookingCard
              key={b.id}
              booking={b}
              isPast={activeTab === 'past'}
              onClockIn={() => clockIn(b.assignment_id)}
              onClockOut={() => clockOut(b.assignment_id)}
              clocking={clockingId === b.assignment_id}
              onCancel={() => confirmCancel(b)}
              canceling={cancelingId === b.id}
            />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function BookingCard({
  booking, isPast, onClockIn, onClockOut, clocking, onCancel, canceling,
}: {
  booking: Booking;
  isPast: boolean;
  onClockIn: () => void;
  onClockOut: () => void;
  clocking: boolean;
  onCancel: () => void;
  canceling: boolean;
}) {
  const a = booking.assignments;
  const rated = booking.myRating;
  const log = booking.shiftLog;
  const hours = calcHours(a.start_time, a.end_time);
  const earnings = hours && a.hourly_rate ? hours * a.hourly_rate : null;
  const TODAY = new Date().toISOString().split('T')[0];
  const isToday = a.date === TODAY;

  function fmtTime(iso: string) {
    return new Date(iso).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
  }

  function actualHours(): number | null {
    if (!log?.clocked_in_at || !log?.clocked_out_at) return null;
    const diff = new Date(log.clocked_out_at).getTime() - new Date(log.clocked_in_at).getTime();
    return Math.round((diff / 3600000) * 10) / 10;
  }

  const worked = actualHours();
  const actualEarnings = worked && a.hourly_rate ? Math.round(worked * a.hourly_rate) : null;

  return (
    <View style={[styles.card, isPast && styles.cardPast]}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>{a.title}</Text>
        {isPast && rated && <StarRating value={rated.rating} size={14} />}
        {isPast && !rated && (
          <View style={styles.noRatingBadge}>
            <Text style={styles.noRatingText}>Ej betygsatt</Text>
          </View>
        )}
      </View>

      <View style={styles.metaGrid}>
        <MetaPill icon="📅" text={a.date} />
        <MetaPill icon="🕐" text={a.end_time ? `${a.start_time}–${a.end_time}` : a.start_time} />
        <MetaPill icon="📍" text={a.location} />
        <MetaPill icon="🎭" text={a.role} />
        {a.hourly_rate && <MetaPill icon="💰" text={`${a.hourly_rate} kr/h`} />}
        {earnings && !worked && <MetaPill icon="≈" text={`~${earnings.toLocaleString('sv-SE')} kr`} />}
        {actualEarnings && <MetaPill icon="✓" text={`${actualEarnings.toLocaleString('sv-SE')} kr`} />}
      </View>

      {/* Clock in/out — only on today's upcoming shifts */}
      {!isPast && isToday && (
        <View style={styles.clockRow}>
          {!log?.clocked_in_at ? (
            <TouchableOpacity
              style={styles.clockInBtn}
              onPress={onClockIn}
              disabled={clocking}
              activeOpacity={0.8}
            >
              {clocking
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.clockBtnText}>⏱ Stämpla in</Text>}
            </TouchableOpacity>
          ) : !log?.clocked_out_at ? (
            <View style={styles.clockedInRow}>
              <View style={styles.clockedInInfo}>
                <Text style={styles.clockedInLabel}>Instämplad kl. {fmtTime(log.clocked_in_at)}</Text>
              </View>
              <TouchableOpacity
                style={styles.clockOutBtn}
                onPress={onClockOut}
                disabled={clocking}
                activeOpacity={0.8}
              >
                {clocking
                  ? <ActivityIndicator color={Colors.primary} size="small" />
                  : <Text style={styles.clockOutText}>Stämpla ut</Text>}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.workedBox}>
              <Text style={styles.workedText}>
                ✓ Arbetat {worked}h  ({fmtTime(log.clocked_in_at!)} – {fmtTime(log.clocked_out_at!)})
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Show worked hours on past shifts */}
      {isPast && worked && (
        <View style={styles.workedBox}>
          <Text style={styles.workedText}>⏱ Faktiska timmar: {worked}h</Text>
        </View>
      )}

      {/* Cancel acceptance — only before clocking in */}
      {!isPast && !log?.clocked_in_at && (
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={onCancel}
          disabled={canceling}
          activeOpacity={0.8}
        >
          {canceling
            ? <ActivityIndicator color={Colors.error} size="small" />
            : <Text style={styles.cancelBtnText}>Ångra åtagande</Text>}
        </TouchableOpacity>
      )}

      {rated?.note && (
        <View style={styles.noteBox}>
          <Text style={styles.noteLabel}>Admin-kommentar</Text>
          <Text style={styles.noteText}>{rated.note}</Text>
        </View>
      )}
    </View>
  );
}

function TabBtn({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Text
      style={[styles.tab, active && styles.tabActive]}
      onPress={onPress}
    >
      {label}
    </Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, paddingBottom: 40 },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { fontSize: 10, color: Colors.textMuted, marginTop: 2, fontWeight: '600' },

  earningsCard: {
    backgroundColor: Colors.accentLight,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.accent,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  earningsLabel: { fontSize: 13, fontWeight: '600', color: Colors.accentDark },
  earningsValue: { fontSize: 22, fontWeight: '800', color: Colors.accentDark },

  tabs: { flexDirection: 'row', marginBottom: 16, gap: 8 },
  tab: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textMuted,
    overflow: 'hidden',
  },
  tabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
    color: '#fff',
  },

  emptyBox: { marginTop: 48, alignItems: 'center', gap: 8, backgroundColor: Colors.card, borderRadius: 16, padding: 32 },
  emptyIcon: { fontSize: 36 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 13, color: Colors.textMuted, textAlign: 'center' },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardPast: { opacity: 0.85 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1, marginRight: 8 },
  noRatingBadge: {
    backgroundColor: Colors.background,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  noRatingText: { fontSize: 10, color: Colors.textMuted, fontWeight: '500' },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaPill: {
    backgroundColor: Colors.background,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metaText: { fontSize: 11, color: Colors.textSecondary },
  clockRow: { marginTop: 10 },
  clockInBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  clockBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  clockedInRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clockedInInfo: { flex: 1, backgroundColor: Colors.successBg, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10 },
  clockedInLabel: { fontSize: 12, color: Colors.success, fontWeight: '600' },
  clockOutBtn: {
    backgroundColor: Colors.accentLight,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  clockOutText: { color: Colors.accentDark, fontWeight: '700', fontSize: 13 },
  workedBox: {
    marginTop: 8,
    backgroundColor: Colors.successBg,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  workedText: { fontSize: 12, color: Colors.success, fontWeight: '600' },

  noteBox: {
    marginTop: 10,
    backgroundColor: Colors.infoBg,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  noteLabel: { fontSize: 10, fontWeight: '700', color: Colors.info, marginBottom: 3, textTransform: 'uppercase', letterSpacing: 0.5 },
  noteText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  cancelBtn: {
    marginTop: 10,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  cancelBtnText: { color: Colors.error, fontWeight: '600', fontSize: 13 },
});
