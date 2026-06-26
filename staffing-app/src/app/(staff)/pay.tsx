import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

type PayEntry = {
  assignmentId: string;
  title: string;
  date: string;
  hourlyRate: number | null;
  hours: number | null;
  earnings: number;
};

function scheduledHours(start: string, end: string | null): number | null {
  if (!end) return null;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  return diff > 0 ? Math.round((diff / 60) * 10) / 10 : null;
}

function actualHours(clockedInAt: string | null, clockedOutAt: string | null): number | null {
  if (!clockedInAt || !clockedOutAt) return null;
  const diff = new Date(clockedOutAt).getTime() - new Date(clockedInAt).getTime();
  return diff > 0 ? Math.round((diff / 3600000) * 10) / 10 : null;
}

export default function StaffPayScreen() {
  const { session } = useAuth();
  const [entries, setEntries] = useState<PayEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function fetchPay() {
    if (!session?.user.id) return;

    const [{ data: apps }, { data: logs }] = await Promise.all([
      supabase
        .from('assignment_applications')
        .select('assignment_id, assignments(id, title, date, start_time, end_time, hourly_rate, status)')
        .eq('staff_id', session.user.id)
        .eq('status', 'accepted'),
      supabase
        .from('shift_logs')
        .select('assignment_id, clocked_in_at, clocked_out_at')
        .eq('staff_id', session.user.id),
    ]);

    const logsMap = new Map((logs ?? []).map(l => [l.assignment_id, l]));

    const closed = (apps as any[] ?? [])
      .filter(app => app.assignments?.status === 'closed')
      .map(app => {
        const a = app.assignments;
        const log = logsMap.get(app.assignment_id);
        const hours = actualHours(log?.clocked_in_at ?? null, log?.clocked_out_at ?? null)
          ?? scheduledHours(a.start_time, a.end_time);
        const earnings = hours && a.hourly_rate ? Math.round(hours * a.hourly_rate) : 0;
        return {
          assignmentId: a.id,
          title: a.title,
          date: a.date,
          hourlyRate: a.hourly_rate,
          hours,
          earnings,
        };
      })
      .sort((x, y) => y.date.localeCompare(x.date));

    setEntries(closed);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchPay(); }, [session?.user.id]);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchPay(); }, []);

  const now = new Date();
  const monthEntries = entries.filter(e => {
    const d = new Date(e.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const monthTotal = monthEntries.reduce((s, e) => s + e.earnings, 0);
  const allTimeTotal = entries.reduce((s, e) => s + e.earnings, 0);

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
        <LinearGradient
          colors={['#0A1628', '#0E2240', '#14355A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.totalCard}
        >
          <Text style={styles.totalLabel}>Intjänat denna månad</Text>
          <Text style={styles.totalValue}>{monthTotal.toLocaleString('sv-SE')} kr</Text>
          <View style={styles.divider} />
          <Text style={styles.totalLabel}>Totalt intjänat</Text>
          <Text style={styles.allTimeValue}>{allTimeTotal.toLocaleString('sv-SE')} kr</Text>
        </LinearGradient>

        <Text style={styles.sectionTitle}>Per uppdrag</Text>

        {entries.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>💰</Text>
            <Text style={styles.emptyTitle}>Inget intjänat ännu</Text>
            <Text style={styles.emptyText}>Visas när dina avklarade uppdrag stängts</Text>
          </View>
        ) : (
          entries.map(e => (
            <View key={e.assignmentId} style={styles.card}>
              <View style={styles.cardLeft}>
                <Text style={styles.cardTitle} numberOfLines={1}>{e.title}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.meta}>{e.date}</Text>
                  {e.hourlyRate != null && <Text style={styles.meta}> · {e.hourlyRate} kr/h</Text>}
                  {e.hours != null && <Text style={styles.meta}> · {e.hours}h</Text>}
                </View>
              </View>
              <View style={styles.cardRight}>
                <Text style={styles.earningsValue}>{e.earnings.toLocaleString('sv-SE')}</Text>
                <Text style={styles.earningsCurrency}>kr</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, paddingBottom: 40 },

  totalCard: { borderRadius: 22, padding: 24, marginBottom: 24 },
  totalLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  totalValue: { color: Colors.accent, fontSize: 34, fontWeight: '900', letterSpacing: -1, marginTop: 4 },
  allTimeValue: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 4 },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: 16 },

  sectionTitle: { fontSize: 13, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 },

  emptyBox: { backgroundColor: Colors.card, borderRadius: 14, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: Colors.border, gap: 6 },
  emptyIcon: { fontSize: 36 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', lineHeight: 18 },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLeft: { flex: 1, marginRight: 12 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  metaRow: { flexDirection: 'row', marginTop: 2 },
  meta: { fontSize: 12, color: Colors.textMuted },
  cardRight: { alignItems: 'flex-end' },
  earningsValue: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary },
  earningsCurrency: { fontSize: 11, color: Colors.textMuted, fontWeight: '600' },
});
