import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { StaffCvCard } from '../../components/ui/StaffCvCard';
import { Colors } from '../../constants/colors';
import { supabase } from '../../lib/supabase';

type ApprovalStatus = 'pending' | 'approved' | 'rejected';

interface StaffMember {
  id: string;
  full_name: string;
  phone: string | null;
  avg_rating?: number | null;
  staff_details: {
    experience: string | null;
    roles: string[];
    specialties: string[] | null;
    years_experience: number | null;
    avatar_url: string | null;
    approval_status: ApprovalStatus;
  } | null;
}

const STATUS = {
  pending:  { label: 'Väntar',   color: Colors.warning,  bg: Colors.warningBg },
  approved: { label: 'Godkänd',  color: Colors.success,  bg: Colors.successBg },
  rejected: { label: 'Avvisad',  color: Colors.error,    bg: Colors.errorBg },
};

export default function AdminStaffScreen() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<StaffMember | null>(null);
  const [updating, setUpdating] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | 'all'>('all');

  async function fetchStaff() {
    const { data: members } = await supabase
      .from('profiles')
      .select('id, full_name, phone, staff_details(experience, roles, specialties, years_experience, avatar_url, approval_status)')
      .eq('role', 'staff')
      .order('full_name');

    if (!members) { setLoading(false); setRefreshing(false); return; }

    const { data: ratings } = await supabase
      .from('staff_ratings')
      .select('staff_id, rating');

    const ratingMap: Record<string, number[]> = {};
    ratings?.forEach(r => {
      if (!ratingMap[r.staff_id]) ratingMap[r.staff_id] = [];
      ratingMap[r.staff_id].push(r.rating);
    });

    const enriched = (members as unknown as StaffMember[]).map(m => ({
      ...m,
      avg_rating: ratingMap[m.id]?.length
        ? Math.round((ratingMap[m.id].reduce((s, v) => s + v, 0) / ratingMap[m.id].length) * 10) / 10
        : null,
    }));

    setStaff(enriched);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchStaff(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchStaff(); }, []);

  async function setApproval(memberId: string, status: ApprovalStatus) {
    setUpdating(true);
    const { error } = await supabase
      .from('staff_details')
      .upsert({ id: memberId, approval_status: status });

    if (error) {
      setUpdating(false);
      Alert.alert('Fel', error.message);
      return;
    }

    setStaff(prev =>
      prev.map(m =>
        m.id === memberId
          ? { ...m, staff_details: { ...(m.staff_details ?? { experience: null, roles: [], specialties: [], years_experience: null, avatar_url: null }), approval_status: status } }
          : m
      )
    );
    if (selected?.id === memberId) {
      setSelected(prev =>
        prev
          ? { ...prev, staff_details: { ...(prev.staff_details ?? { experience: null, roles: [], specialties: [], years_experience: null, avatar_url: null }), approval_status: status } }
          : prev
      );
    }
    setUpdating(false);
  }

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter(m => {
      const matchesStatus = statusFilter === 'all' || (m.staff_details?.approval_status ?? 'pending') === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      const haystack = `${m.full_name} ${m.phone ?? ''} ${(m.staff_details?.roles ?? []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [staff, search, statusFilter]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}><ActivityIndicator color={Colors.accent} size="large" /></View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        <TextInput
          style={styles.searchInput}
          placeholder="Sök på namn, telefon eller roll..."
          placeholderTextColor={Colors.textMuted}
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
                {s === 'all' ? 'Alla' : STATUS[s].label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {filteredStaff.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyTitle}>
              {staff.length === 0 ? 'Ingen personal registrerad' : 'Inga träffar'}
            </Text>
            <Text style={styles.emptyText}>
              {staff.length === 0 ? 'Personal som skapar konton visas här' : 'Prova en annan sökning eller filter'}
            </Text>
          </View>
        ) : (
          filteredStaff.map(member => {
            const details = member.staff_details;
            const approval = STATUS[details?.approval_status ?? 'pending'];
            const initials = member.full_name
              .split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();

            return (
              <TouchableOpacity
                key={member.id}
                style={styles.card}
                onPress={() => setSelected(member)}
                activeOpacity={0.8}
              >
                <View style={styles.cardLeft}>
                  {details?.avatar_url ? (
                    <Image source={{ uri: details.avatar_url }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarInitials}>{initials}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardName}>{member.full_name}</Text>
                    <View style={[styles.badge, { backgroundColor: approval.bg }]}>
                      <Text style={[styles.badgeText, { color: approval.color }]}>{approval.label}</Text>
                    </View>
                  </View>

                  {member.phone && (
                    <Text style={styles.cardPhone}>{member.phone}</Text>
                  )}

                  {details?.roles && details.roles.length > 0 && (
                    <View style={styles.roleRow}>
                      {details.roles.map(r => (
                        <View key={r} style={styles.rolePill}>
                          <Text style={styles.roleText}>{r}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {member.avg_rating !== null && member.avg_rating !== undefined && (
                    <View style={styles.ratingRow}>
                      <StarRating value={Math.round(member.avg_rating)} size={13} />
                      <Text style={styles.ratingLabel}>{member.avg_rating.toFixed(1)}</Text>
                    </View>
                  )}

                  {details?.experience && (
                    <Text style={styles.experience} numberOfLines={2}>
                      {details.experience}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Profile detail modal */}
      <Modal
        visible={!!selected}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelected(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Personalprofil</Text>
            <TouchableOpacity onPress={() => setSelected(null)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {selected && <ProfileDetail member={selected} onApprove={setApproval} updating={updating} />}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

function ProfileDetail({
  member,
  onApprove,
  updating,
}: {
  member: StaffMember;
  onApprove: (id: string, status: ApprovalStatus) => void;
  updating: boolean;
}) {
  const details = member.staff_details;
  const approval = STATUS[details?.approval_status ?? 'pending'];
  const currentStatus = details?.approval_status ?? 'pending';

  return (
    <>
      <StaffCvCard
        fullName={member.full_name}
        avatarUrl={details?.avatar_url ?? null}
        avgRating={member.avg_rating ?? null}
        yearsExperience={details?.years_experience ?? null}
        roles={details?.roles ?? []}
        specialties={details?.specialties ?? []}
        experience={details?.experience ?? null}
      />

      <View style={styles.metaRow}>
        {member.phone && <Text style={styles.profilePhone}>{member.phone}</Text>}
        <View style={[styles.badge, { backgroundColor: approval.bg }]}>
          <Text style={[styles.badgeText, { color: approval.color }]}>{approval.label}</Text>
        </View>
      </View>

      {!details && (
        <View style={styles.noProfile}>
          <Text style={styles.noProfileText}>Personen har inte fyllt i sin profil ännu.</Text>
        </View>
      )}

      {/* Approve / Reject actions */}
      <View style={styles.actionSection}>
        <Text style={styles.sectionLabel}>Godkännande</Text>
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.actionBtn,
              styles.approveBtn,
              currentStatus === 'approved' && styles.actionBtnActive,
            ]}
            onPress={() => onApprove(member.id, 'approved')}
            disabled={updating || currentStatus === 'approved'}
            activeOpacity={0.8}
          >
            {updating && currentStatus !== 'approved' ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.actionBtnText}>
                {currentStatus === 'approved' ? '✓ Godkänd' : 'Godkänn'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              styles.rejectBtn,
              currentStatus === 'rejected' && styles.rejectBtnActive,
            ]}
            onPress={() => onApprove(member.id, 'rejected')}
            disabled={updating || currentStatus === 'rejected'}
            activeOpacity={0.8}
          >
            {updating && currentStatus !== 'rejected' ? (
              <ActivityIndicator color={Colors.error} size="small" />
            ) : (
              <Text style={[styles.actionBtnText, styles.rejectBtnText]}>
                {currentStatus === 'rejected' ? '✕ Avvisad' : 'Avvisa'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, paddingBottom: 40 },

  searchInput: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  filterPillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterPillText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  filterPillTextActive: { color: '#fff' },

  emptyBox: { marginTop: 80, alignItems: 'center', gap: 8, backgroundColor: Colors.card, borderRadius: 16, padding: 32 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 13, color: Colors.textMuted },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardLeft: { justifyContent: 'flex-start' },
  avatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: Colors.accent },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.accent,
  },
  avatarInitials: { fontSize: 18, fontWeight: '700', color: '#fff' },
  cardBody: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  cardName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, flex: 1, marginRight: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  cardPhone: { fontSize: 12, color: Colors.textMuted, marginBottom: 6 },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  rolePill: {
    backgroundColor: Colors.background,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  roleText: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500' },
  experience: { fontSize: 12, color: Colors.textMuted, lineHeight: 17 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  ratingLabel: { fontSize: 11, color: Colors.textMuted, fontWeight: '600' },
  profileRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  profileRatingLabel: { fontSize: 13, color: Colors.textMuted, fontWeight: '600' },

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
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.textPrimary },
  closeBtn: { padding: 4 },
  closeBtnText: { fontSize: 18, color: Colors.textMuted },
  modalBody: { padding: 20, paddingBottom: 48 },

  profileHeader: { alignItems: 'center', marginBottom: 28 },
  profileAvatar: { width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: Colors.accent, marginBottom: 12 },
  profileAvatarPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.accent,
    marginBottom: 12,
  },
  profileAvatarInitials: { fontSize: 36, fontWeight: '700', color: '#fff' },
  profileName: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary },
  profilePhone: { fontSize: 14, color: Colors.textMuted },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 20,
  },

  section: { marginBottom: 20 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  sectionBody: { fontSize: 14, color: Colors.textSecondary, lineHeight: 21 },
  rolePillLarge: {
    backgroundColor: Colors.background,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  rolePillLargeText: { fontSize: 13, color: Colors.textPrimary, fontWeight: '600' },

  noProfile: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  noProfileText: { fontSize: 13, color: Colors.textMuted, textAlign: 'center' },

  actionSection: { marginTop: 8 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveBtn: { backgroundColor: Colors.primary },
  actionBtnActive: { backgroundColor: Colors.success },
  rejectBtn: {
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  rejectBtnActive: { borderColor: Colors.error, backgroundColor: Colors.errorBg },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  rejectBtnText: { color: Colors.error },
});
