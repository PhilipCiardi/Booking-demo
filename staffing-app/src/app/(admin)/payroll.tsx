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
import { supabase } from '../../lib/supabase';

type StaffPay = {
  staff_id: string;
  full_name: string;
  shifts: number;
  hours: number;
  earnings: number;
};

function calcHours(start: string, end: string | null): number {
  if (!end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  return diff > 0 ? Math.round((diff / 60) * 10) / 10 : 0;
}

export default function PayrollScreen() {
  const [payroll, setPayroll] = useState<StaffPay[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalPayout, setTotalPayout] = useState(0);
  const [totalHours, setTotalHours] = useState(0);

  async function fetchPayroll() {
    const { data: assignments } = await supabase
      .from('assignments')
      .select('id, start_time, end_time, hourly_rate')
      .eq('status', 'closed');

    if (!assignments || assignments.length === 0) {
      setPayroll([]);
      setTotalPayout(0);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const ids = assignments.map(a => a.id);
    const { data: apps } = await supabase
      .from('assignment_applications')
      .select('staff_id, assignment_id, profiles(full_name)')
      .in('assignment_id', ids)
      .eq('status', 'accepted');

    if (!apps) {
      setPayroll([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const aMap = new Map(assignments.map(a => [a.id, a]));
    const staffMap = new Map<string, StaffPay>();

    for (const app of apps) {
      const a = aMap.get(app.assignment_id);
      if (!a) continue;
      const hours = calcHours(a.start_time, a.end_time);
      const earnings = hours && a.hourly_rate ? hours * a.hourly_rate : 0;

      if (!staffMap.has(app.staff_id)) {
        staffMap.set(app.staff_id, {
          staff_id: app.staff_id,
          full_name: (app.profiles as any)?.full_name ?? 'Okänd',
          shifts: 0,
          hours: 0,
          earnings: 0,
        });
      }
      const entry = staffMap.get(app.staff_id)!;
      entry.shifts++;
      entry.hours = Math.round((entry.hours + hours) * 10) / 10;
      entry.earnings = Math.round((entry.earnings + earnings) * 100) / 100;
    }

    const list = Array.from(staffMap.values()).sort((a, b) => b.earnings - a.earnings);
    const total = list.reduce((s, e) => s + e.earnings, 0);
    const hours = list.reduce((s, e) => s + e.hours, 0);

    setPayroll(list);
    setTotalPayout(Math.round(total));
    setTotalHours(Math.round(hours * 10) / 10);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchPayroll(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchPayroll(); }, []);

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
          <View style={styles.heroBubble1} />
          <Text style={styles.totalLabel}>Total lönesumma</Text>
          <Text style={styles.totalValue}>{totalPayout.toLocaleString('sv-SE')} kr</Text>
          <View style={styles.totalMeta}>
            <Text style={styles.totalMetaText}>{payroll.length} personal</Text>
            <Text style={styles.totalMetaDot}>·</Text>
            <Text style={styles.totalMetaText}>{totalHours} timmar totalt</Text>
          </View>
        </LinearGradient>

        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
        ) : payroll.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>💰</Text>
            <Text style={styles.emptyTitle}>Ingen lönedata ännu</Text>
            <Text style={styles.emptyText}>
              Visas när uppdrag stängs och timlön är inlagd
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Intjänat per personal</Text>
            {payroll.map((s, i) => (
              <View key={s.staff_id} style={styles.card}>
                <View style={styles.cardLeft}>
                  <View style={[styles.rankBadge, i === 0 && styles.rankFirst]}>
                    <Text style={[styles.rankText, i === 0 && styles.rankFirstText]}>{i + 1}</Text>
                  </View>
                  <View>
                    <Text style={styles.name}>{s.full_name}</Text>
                    <View style={styles.metaRow}>
                      <Text style={styles.meta}>{s.shifts} pass</Text>
                      {s.hours > 0 && <Text style={styles.meta}> · {s.hours}h</Text>}
                    </View>
                  </View>
                </View>
                <View style={styles.cardRight}>
                  <Text style={styles.earningsValue}>{s.earnings.toLocaleString('sv-SE')}</Text>
                  <Text style={styles.earningsCurrency}>kr</Text>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  container: { padding: 20, paddingBottom: 40 },

  totalCard: { borderRadius: 22, padding: 24, marginBottom: 24, overflow: 'hidden' },
  heroBubble1: {
    position: 'absolute', right: -30, top: -30,
    width: 140, height: 140, borderRadius: 70,
    backgroundColor: 'rgba(201,169,110,0.08)',
  },
  totalLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 8 },
  totalValue: { color: Colors.accent, fontSize: 38, fontWeight: '900', letterSpacing: -1, marginTop: 4 },
  totalMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  totalMetaText: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '500' },
  totalMetaDot: { color: 'rgba(255,255,255,0.3)', fontSize: 12 },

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
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankFirst: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  rankText: { fontSize: 13, fontWeight: '800', color: Colors.textMuted },
  rankFirstText: { color: Colors.primary },
  name: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  metaRow: { flexDirection: 'row', marginTop: 2 },
  meta: { fontSize: 12, color: Colors.textMuted },
  cardRight: { alignItems: 'flex-end' },
  earningsValue: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  earningsCurrency: { fontSize: 11, color: Colors.textMuted, fontWeight: '600' },
});
