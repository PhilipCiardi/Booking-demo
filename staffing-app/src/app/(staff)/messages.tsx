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

type Message = {
  id: string;
  from_name: string;
  content: string;
  created_at: string;
};

export default function StaffMessagesScreen() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function fetchMessages() {
    const { data } = await supabase
      .from('messages')
      .select('id, from_name, content, created_at')
      .eq('is_broadcast', true)
      .order('created_at', { ascending: false });
    setMessages((data as Message[]) ?? []);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchMessages(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchMessages(); }, []);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
        ) : messages.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>💬</Text>
            <Text style={styles.emptyTitle}>Inga meddelanden</Text>
            <Text style={styles.emptyText}>Meddelanden från admin visas här</Text>
          </View>
        ) : (
          messages.map((m, i) => (
            <View key={m.id} style={[styles.card, i === 0 && styles.cardNew]}>
              <View style={styles.cardHeader}>
                <View style={styles.avatarBubble}>
                  <Text style={styles.avatarText}>A</Text>
                </View>
                <View style={styles.headerText}>
                  <Text style={styles.fromName}>{m.from_name}</Text>
                  <Text style={styles.time}>{formatTime(m.created_at)}</Text>
                </View>
                {i === 0 && (
                  <View style={styles.newBadge}>
                    <Text style={styles.newBadgeText}>Nytt</Text>
                  </View>
                )}
              </View>
              <Text style={styles.content}>{m.content}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  container: { padding: 16, paddingBottom: 40 },

  emptyBox: { marginTop: 60, alignItems: 'center', gap: 8, backgroundColor: Colors.card, borderRadius: 16, padding: 32 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  emptyText: { fontSize: 13, color: Colors.textMuted },

  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  cardNew: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentLight,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: Colors.accent, fontSize: 16, fontWeight: '800' },
  headerText: { flex: 1 },
  fromName: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },
  time: { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  newBadge: {
    backgroundColor: Colors.accent,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  newBadgeText: { fontSize: 10, fontWeight: '700', color: Colors.primary },
  content: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20 },
});
