import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';

const WEEKDAYS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];
const MONTHS_SE = [
  'Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni',
  'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December',
];

function toDateStr(date: Date): string {
  return date.toISOString().split('T')[0];
}

function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = [];
  const d = new Date(year, month, 1);
  while (d.getMonth() === month) {
    days.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return days;
}

// Monday=0 ... Sunday=6
function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export default function AvailabilityScreen() {
  const { session } = useAuth();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = toDateStr(today);

  const [monthOffset, setMonthOffset] = useState(0);
  const [available, setAvailable] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  const viewDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const days = getDaysInMonth(year, month);
  const firstOffset = weekdayIndex(days[0]);

  const fetchAvailability = useCallback(async () => {
    if (!session?.user.id) return;
    const { data } = await supabase
      .from('staff_availability')
      .select('date')
      .eq('staff_id', session.user.id);
    setAvailable(new Set((data ?? []).map(r => r.date)));
    setLoading(false);
  }, [session?.user.id]);

  useEffect(() => { fetchAvailability(); }, [fetchAvailability]);

  async function toggleDay(dateStr: string) {
    if (!session?.user.id || toggling) return;
    setToggling(dateStr);

    if (available.has(dateStr)) {
      const { error } = await supabase
        .from('staff_availability')
        .delete()
        .eq('staff_id', session.user.id)
        .eq('date', dateStr);
      if (error) { Alert.alert('Fel', error.message); setToggling(null); return; }
      setAvailable(prev => { const s = new Set(prev); s.delete(dateStr); return s; });
    } else {
      const { error } = await supabase
        .from('staff_availability')
        .insert({ staff_id: session.user.id, date: dateStr });
      if (error) { Alert.alert('Fel', error.message); setToggling(null); return; }
      setAvailable(prev => new Set([...prev, dateStr]));
    }
    setToggling(null);
  }

  const availableThisMonth = days.filter(d => available.has(toDateStr(d))).length;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.container}>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Markera din tillgänglighet</Text>
          <Text style={styles.infoText}>
            Tryck på en dag för att markera att du kan jobba. Admin ser dina tillgängliga dagar när de skapar uppdrag.
          </Text>
        </View>

        <View style={styles.calendarCard}>
          {/* Month navigation */}
          <View style={styles.monthNav}>
            <TouchableOpacity
              style={styles.navBtn}
              onPress={() => setMonthOffset(v => v - 1)}
              disabled={monthOffset <= 0}
            >
              <Text style={[styles.navBtnText, monthOffset <= 0 && styles.navBtnDisabled]}>‹</Text>
            </TouchableOpacity>

            <View style={styles.monthCenter}>
              <Text style={styles.monthTitle}>{MONTHS_SE[month]} {year}</Text>
              {availableThisMonth > 0 && (
                <Text style={styles.monthSub}>{availableThisMonth} dagar markerade</Text>
              )}
            </View>

            <TouchableOpacity
              style={styles.navBtn}
              onPress={() => setMonthOffset(v => v + 1)}
              disabled={monthOffset >= 5}
            >
              <Text style={[styles.navBtnText, monthOffset >= 5 && styles.navBtnDisabled]}>›</Text>
            </TouchableOpacity>
          </View>

          {/* Weekday headers */}
          <View style={styles.weekRow}>
            {WEEKDAYS.map((d, i) => (
              <Text key={i} style={[styles.weekDay, (i === 5 || i === 6) && styles.weekDayWeekend]}>
                {d}
              </Text>
            ))}
          </View>

          {/* Calendar grid */}
          {loading ? (
            <ActivityIndicator color={Colors.accent} style={{ marginTop: 32 }} />
          ) : (
            <View style={styles.grid}>
              {/* Empty cells before first day */}
              {Array.from({ length: firstOffset }).map((_, i) => (
                <View key={`empty-${i}`} style={styles.cell} />
              ))}

              {days.map(day => {
                const str = toDateStr(day);
                const isPast = day < today;
                const isToday = str === todayStr;
                const isAvailable = available.has(str);
                const isToggling = toggling === str;
                const isWeekend = day.getDay() === 0 || day.getDay() === 6;

                return (
                  <TouchableOpacity
                    key={str}
                    style={[
                      styles.cell,
                      isAvailable && styles.cellAvailable,
                      isToday && styles.cellToday,
                      isPast && styles.cellPast,
                    ]}
                    onPress={() => !isPast && toggleDay(str)}
                    disabled={isPast || !!isToggling}
                    activeOpacity={0.7}
                  >
                    {isToggling
                      ? <ActivityIndicator size="small" color={isAvailable ? '#fff' : Colors.accent} />
                      : <Text style={[
                          styles.cellText,
                          isAvailable && styles.cellTextAvailable,
                          isToday && !isAvailable && styles.cellTextToday,
                          isPast && styles.cellTextPast,
                          isWeekend && !isAvailable && !isPast && styles.cellTextWeekend,
                        ]}>
                          {day.getDate()}
                        </Text>
                    }
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Legend */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: Colors.accent }]} />
              <Text style={styles.legendText}>Tillgänglig</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: Colors.border }]} />
              <Text style={styles.legendText}>Ej markerad</Text>
            </View>
          </View>
        </View>

      </ScrollView>
    </Screen>
  );
}

const CELL_SIZE = 44;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  container: { padding: 16, paddingBottom: 48 },

  infoCard: {
    backgroundColor: Colors.accentLight,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  infoTitle: { fontSize: 14, fontWeight: '700', color: Colors.accentDark, marginBottom: 4 },
  infoText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },

  calendarCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
  },

  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  navBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  navBtnText: { fontSize: 28, color: Colors.textPrimary, fontWeight: '300' },
  navBtnDisabled: { color: Colors.border },
  monthCenter: { alignItems: 'center' },
  monthTitle: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.3 },
  monthSub: { fontSize: 12, color: Colors.accent, fontWeight: '600', marginTop: 2 },

  weekRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
  weekDayWeekend: { color: Colors.accent },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  cellAvailable: {
    backgroundColor: Colors.accent,
    borderRadius: 22,
    transform: [{ scale: 0.85 }],
  },
  cellToday: {
    borderWidth: 2,
    borderColor: Colors.accent,
    borderRadius: 22,
    transform: [{ scale: 0.85 }],
  },
  cellPast: { opacity: 0.25 },
  cellText: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  cellTextAvailable: { color: '#fff', fontWeight: '800' },
  cellTextToday: { color: Colors.accent },
  cellTextPast: { color: Colors.textMuted },
  cellTextWeekend: { color: Colors.accent },

  legend: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 20 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontSize: 12, color: Colors.textMuted, fontWeight: '600' },
});
