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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/ui/Button';
import { DateInput } from '../../components/ui/DateInput';
import { Input } from '../../components/ui/Input';
import { TimeInput } from '../../components/ui/TimeInput';
import { useAuth } from '../../context/AuthContext';
import { notifyAllStaff } from '../../lib/notifications';
import { supabase } from '../../lib/supabase';
import { CustomerRequest } from '../../types';

type RequestWithCustomer = CustomerRequest;

interface MatchedStaff {
  id: string;
  full_name: string;
}

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  pending:  { label: 'Ny',        color: '#92400e', bg: '#fef3c7' },
  approved: { label: 'Hanterad', color: '#065f46', bg: '#d1fae5' },
  rejected: { label: 'Avvisad',  color: '#991b1b', bg: '#fee2e2' },
};

const ROLES = ['Servitör', 'Bartender', 'Värd'];

export default function AdminRequestsScreen() {
  const { session } = useAuth();
  const [requests, setRequests] = useState<RequestWithCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selected, setSelected] = useState<RequestWithCustomer | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Assignment form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [role, setRole] = useState('');
  const [staffNeeded, setStaffNeeded] = useState(1);
  const [description, setDescription] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [matchedStaff, setMatchedStaff] = useState<MatchedStaff[] | null>(null);
  const [matchedLoading, setMatchedLoading] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  async function fetchMatchedStaff(forDate: string, forRole: string) {
    if (!forDate) { setMatchedStaff(null); return; }
    setMatchedLoading(true);

    const { data: avail } = await supabase
      .from('staff_availability')
      .select('staff_id')
      .eq('date', forDate);

    const staffIds = (avail ?? []).map(a => a.staff_id);
    if (staffIds.length === 0) {
      setMatchedStaff([]);
      setMatchedLoading(false);
      return;
    }

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, staff_details(roles, approval_status)')
      .in('id', staffIds);

    const matched = (profiles as any[] ?? [])
      .filter(p => p.staff_details?.approval_status === 'approved')
      .filter(p => !forRole || (p.staff_details?.roles ?? []).includes(forRole))
      .map(p => ({ id: p.id, full_name: p.full_name }));

    setMatchedStaff(matched);
    setMatchedLoading(false);
  }

  async function fetchRequests() {
    const { data } = await supabase
      .from('customer_requests')
      .select('*')
      .order('created_at', { ascending: false });
    setRequests((data as RequestWithCustomer[]) ?? []);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchRequests(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchRequests(); }, []);

  function openRequest(req: RequestWithCustomer) {
    setSelected(req);
    setShowForm(false);
    setSubmitSuccess(false);
    // Pre-fill form
    setTitle(`${req.event_type} – ${req.event_date}`);
    setDate(req.event_date);
    setStartTime((req as any).event_time ?? '');
    setEndTime('');
    setLocation(req.location ?? '');
    setRole(req.roles_needed[0] ?? '');
    setStaffNeeded(req.staff_count);
    setDescription(req.description ?? '');
    setHourlyRate('');
    setMatchedStaff(null);
    setFormErrors({});
    fetchMatchedStaff(req.event_date, req.roles_needed[0] ?? '');
  }

  function updateDate(newDate: string) {
    setDate(newDate);
    fetchMatchedStaff(newDate, role);
  }

  function updateRole(newRole: string) {
    setRole(newRole);
    fetchMatchedStaff(date, newRole);
  }

  function validateForm() {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Titel krävs';
    if (!date) e.date = 'Datum krävs';
    if (!startTime) e.startTime = 'Starttid krävs';
    if (!location.trim()) e.location = 'Plats krävs';
    if (!role) e.role = 'Välj en roll';
    setFormErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleCreateAssignment() {
    if (!validateForm() || !selected || !session) return;
    setSubmitting(true);

    const { data: created, error } = await supabase.from('assignments').insert({
      title: title.trim(),
      date,
      start_time: startTime,
      end_time: endTime || null,
      location: location.trim(),
      role,
      staff_needed: staffNeeded,
      hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null,
      description: description.trim() || null,
      created_by: session.user.id,
    }).select('id').single();

    if (error) {
      setFormErrors({ submit: error.message });
      setSubmitting(false);
      return;
    }

    // Mark request as approved and link it to the new assignment
    await supabase
      .from('customer_requests')
      .update({ status: 'approved', assignment_id: created?.id ?? null })
      .eq('id', selected.id);

    notifyAllStaff(
      'Nytt uppdrag tillgängligt!',
      `${title.trim()} – ${date} kl. ${startTime}`,
    );

    setSubmitting(false);
    setSubmitSuccess(true);
    fetchRequests();
  }

  async function rejectRequest() {
    if (!selected) return;
    setRejecting(true);

    await supabase
      .from('customer_requests')
      .update({ status: 'rejected' })
      .eq('id', selected.id);

    setRejecting(false);
    setSelected(prev => prev ? { ...prev, status: 'rejected' } : prev);
    setRequests(prev => prev.map(r => r.id === selected.id ? { ...r, status: 'rejected' } : r));
  }

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter(req => {
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      const haystack = `${req.event_type} ${req.contact_name} ${req.location ?? ''} ${req.roles_needed.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [requests, search, statusFilter]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}><ActivityIndicator size="large" color="#1a1a2e" /></View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <TextInput
          style={styles.searchInput}
          placeholder="Sök på event, kund eller plats..."
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
        />

        <View style={styles.filterRow}>
          {(['all', 'pending', 'approved', 'rejected'] as const).map(s => (
            <TouchableOpacity
              key={s}
              style={[styles.filterPill, statusFilter === s && styles.filterPillActive]}
              onPress={() => setStatusFilter(s)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterPillText, statusFilter === s && styles.filterPillTextActive]}>
                {s === 'all' ? 'Alla' : STATUS_LABELS[s].label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {filteredRequests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>
              {requests.length === 0 ? 'Inga förfrågningar' : 'Inga träffar'}
            </Text>
            <Text style={styles.emptyText}>
              {requests.length === 0 ? 'Kundernas förfrågningar visas här' : 'Prova en annan sökning eller filter'}
            </Text>
          </View>
        ) : (
          filteredRequests.map(req => {
            const status = STATUS_LABELS[req.status] ?? STATUS_LABELS.pending;
            return (
              <TouchableOpacity
                key={req.id}
                style={styles.card}
                onPress={() => openRequest(req)}
                activeOpacity={0.8}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleRow}>
                    <Text style={styles.cardTitle}>{req.event_type}</Text>
                    <Text style={styles.cardCustomer}>
                      {req.contact_name} · {req.contact_phone ?? req.contact_email}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: status.bg }]}>
                    <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
                  </View>
                </View>
                <View style={styles.cardMeta}>
                  <Text style={styles.metaText}>📅 {req.event_date}</Text>
                  {req.event_time && <Text style={styles.metaText}>🕐 {req.event_time}</Text>}
                  {req.location && <Text style={styles.metaText}>📍 {req.location}</Text>}
                  <Text style={styles.metaText}>👥 {req.staff_count} pers.</Text>
                  <Text style={styles.metaText}>🎭 {req.roles_needed.join(', ')}</Text>
                </View>
                {req.description && (
                  <Text style={styles.cardDesc} numberOfLines={2}>{req.description}</Text>
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Detail + Create assignment modal */}
      <Modal
        visible={!!selected}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelected(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selected?.event_type}</Text>
              <TouchableOpacity onPress={() => setSelected(null)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              {/* Request summary */}
              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Kundförfrågan</Text>
                <Row label="Namn" value={selected?.contact_name ?? '–'} />
                <Row label="E-post" value={selected?.contact_email ?? '–'} />
                {selected?.contact_phone && <Row label="Telefon" value={selected.contact_phone} />}
                <Row label="Datum" value={selected?.event_date ?? '–'} />
                {selected?.location && <Row label="Plats" value={selected.location} />}
                <Row label="Personal" value={`${selected?.staff_count} pers.`} />
                <Row label="Roller" value={selected?.roles_needed.join(', ') ?? '–'} />
                {selected?.description && <Row label="Info" value={selected.description} />}
              </View>

              {submitSuccess ? (
                <View style={styles.successBox}>
                  <Text style={styles.successIcon}>✓</Text>
                  <Text style={styles.successTitle}>Uppdrag skapat!</Text>
                  <Text style={styles.successText}>Förfrågan är markerad som hanterad.</Text>
                  <Button title="Stäng" onPress={() => setSelected(null)} style={{ marginTop: 16 }} />
                </View>
              ) : selected?.status === 'rejected' ? (
                <View style={styles.successBox}>
                  <Text style={styles.successIcon}>✕</Text>
                  <Text style={styles.successTitle}>Förfrågan avvisad</Text>
                  <Text style={styles.successText}>Kunden har inte meddelats automatiskt.</Text>
                  <Button title="Stäng" onPress={() => setSelected(null)} style={{ marginTop: 16 }} />
                </View>
              ) : (
                <>
                  {selected?.status === 'pending' && (
                    <TouchableOpacity
                      style={styles.rejectRequestBtn}
                      onPress={rejectRequest}
                      disabled={rejecting}
                      activeOpacity={0.8}
                    >
                      {rejecting
                        ? <ActivityIndicator color="#ef4444" />
                        : <Text style={styles.rejectRequestText}>Avvisa förfrågan</Text>}
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={styles.toggleFormBtn}
                    onPress={() => setShowForm(v => !v)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.toggleFormText}>
                      {showForm ? '− Dölj formulär' : '+ Skapa uppdrag baserat på förfrågan'}
                    </Text>
                  </TouchableOpacity>

                  {showForm && (
                    <View style={styles.assignmentForm}>
                      <Text style={styles.formTitle}>Nytt uppdrag</Text>

                      <Input label="Titel" value={title} onChangeText={setTitle} error={formErrors.title} autoCapitalize="sentences" />
                      <DateInput label="Datum" value={date} onChange={updateDate} error={formErrors.date} />
                      <TimeInput label="Starttid" value={startTime} onChange={setStartTime} error={formErrors.startTime} />
                      <TimeInput label="Sluttid" value={endTime} onChange={setEndTime} optional />
                      <Input label="Plats" value={location} onChangeText={setLocation} error={formErrors.location} autoCapitalize="words" />

                      <Text style={styles.fieldLabel}>Roll</Text>
                      <View style={styles.pillRow}>
                        {ROLES.map(r => (
                          <TouchableOpacity
                            key={r}
                            style={[styles.pill, role === r && styles.pillActive]}
                            onPress={() => updateRole(r)}
                          >
                            <Text style={[styles.pillText, role === r && styles.pillTextActive]}>{r}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      {formErrors.role && <Text style={styles.errorText}>{formErrors.role}</Text>}

                      <View style={styles.staffRow}>
                        <Text style={styles.fieldLabel}>Antal personal</Text>
                        <View style={styles.stepper}>
                          <TouchableOpacity style={styles.stepBtn} onPress={() => setStaffNeeded(v => Math.max(1, v - 1))}>
                            <Text style={styles.stepBtnText}>−</Text>
                          </TouchableOpacity>
                          <Text style={styles.stepValue}>{staffNeeded}</Text>
                          <TouchableOpacity style={styles.stepBtn} onPress={() => setStaffNeeded(v => v + 1)}>
                            <Text style={styles.stepBtnText}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      <Input
                        label="Timlön (kr/h, valfritt)"
                        value={hourlyRate}
                        onChangeText={setHourlyRate}
                        keyboardType="numeric"
                        placeholder="t.ex. 145"
                      />

                      <View style={styles.availabilityBadge}>
                        <Text style={styles.availabilityText}>
                          {matchedLoading
                            ? 'Söker matchad personal...'
                            : matchedStaff === null
                              ? 'Välj datum för att se matchad personal'
                              : matchedStaff.length === 0
                                ? `👥 Ingen tillgänglig personal${role ? ` för ${role}` : ''} ${date}`
                                : `👥 ${matchedStaff.length} matchade: ${matchedStaff.map(s => s.full_name).join(', ')}`}
                        </Text>
                      </View>

                      <Input label="Beskrivning (valfritt)" value={description} onChangeText={setDescription} multiline numberOfLines={3} />

                      {formErrors.submit && (
                        <View style={styles.errorBox}>
                          <Text style={styles.errorBoxText}>{formErrors.submit}</Text>
                        </View>
                      )}

                      <Button title="Skapa uppdrag" onPress={handleCreateAssignment} loading={submitting} />
                    </View>
                  )}
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </Screen>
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
  safe: { flex: 1, backgroundColor: '#f5f5f7' },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, paddingBottom: 40 },
  searchInput: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: '#111827',
    marginBottom: 12,
  },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#fff',
  },
  filterPillActive: { backgroundColor: '#1a1a2e', borderColor: '#1a1a2e' },
  filterPillText: { fontSize: 12, fontWeight: '600', color: '#4b5563' },
  filterPillTextActive: { color: '#fff' },

  emptyBox: { marginTop: 80, alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#374151' },
  emptyText: { fontSize: 13, color: '#9ca3af', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  cardTitleRow: { flex: 1, marginRight: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  cardCustomer: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  cardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  metaText: { fontSize: 12, color: '#4b5563' },
  cardDesc: { fontSize: 12, color: '#9ca3af', marginTop: 4 },
  // Modal
  modalSafe: { flex: 1, backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111827' },
  closeBtn: { padding: 4 },
  closeBtnText: { fontSize: 18, color: '#6b7280' },
  modalBody: { padding: 20, paddingBottom: 48 },
  summaryCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  summaryTitle: { fontSize: 13, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  rowLabel: { fontSize: 13, color: '#6b7280' },
  rowValue: { fontSize: 13, fontWeight: '500', color: '#111827', flex: 1, textAlign: 'right' },
  rejectRequestBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  rejectRequestText: { color: '#b91c1c', fontWeight: '700', fontSize: 14 },
  toggleFormBtn: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  toggleFormText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  assignmentForm: {
    backgroundColor: '#f9fafb',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 16 },
  fieldLabel: { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 8 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#e5e7eb', backgroundColor: '#fff' },
  pillActive: { backgroundColor: '#1a1a2e', borderColor: '#1a1a2e' },
  pillText: { fontSize: 14, color: '#374151', fontWeight: '500' },
  pillTextActive: { color: '#fff' },
  staffRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e5e7eb', alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontSize: 20, color: '#1a1a2e', fontWeight: '600', lineHeight: 22 },
  stepValue: { fontSize: 18, fontWeight: '700', color: '#111827', minWidth: 24, textAlign: 'center' },
  availabilityBadge: {
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  availabilityText: { fontSize: 13, color: '#1e40af', fontWeight: '600' },
  errorText: { fontSize: 12, color: '#ef4444', marginBottom: 10, marginTop: -8 },
  errorBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fca5a5', borderRadius: 10, padding: 12, marginBottom: 14 },
  errorBoxText: { fontSize: 13, color: '#b91c1c' },
  successBox: { alignItems: 'center', paddingVertical: 32 },
  successIcon: { fontSize: 48, color: '#16a34a', marginBottom: 12 },
  successTitle: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 6 },
  successText: { fontSize: 14, color: '#6b7280', textAlign: 'center' },
});
