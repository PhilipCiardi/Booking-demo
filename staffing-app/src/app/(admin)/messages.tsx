import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { Colors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { notifyAllStaff } from '../../lib/notifications';
import { supabase } from '../../lib/supabase';

type Message = {
  id: string;
  from_name: string;
  content: string;
  created_at: string;
};

export default function AdminMessagesScreen() {
  const { profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  async function fetchMessages() {
    const { data } = await supabase
      .from('messages')
      .select('id, from_name, content, created_at')
      .order('created_at', { ascending: false });
    setMessages((data as Message[]) ?? []);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { fetchMessages(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchMessages(); }, []);

  async function sendMessage() {
    if (!text.trim() || !profile) return;
    setSending(true);
    const { error } = await supabase.from('messages').insert({
      from_id: profile.id,
      from_name: profile.full_name,
      content: text.trim(),
      is_broadcast: true,
    });
    if (error) {
      Alert.alert('Fel', error.message);
      setSending(false);
      return;
    }

    notifyAllStaff('Meddelande från admin', text.trim());
    setText('');
    fetchMessages();
    setSending(false);
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
          keyboardShouldPersistTaps="handled"
        >
          {/* Compose */}
          <View style={styles.composeCard}>
            <Text style={styles.composeTitle}>Skicka meddelande</Text>
            <Text style={styles.composeSubtitle}>Skickas som push-notis till all personal</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Skriv ditt meddelande..."
              placeholderTextColor={Colors.textMuted}
              value={text}
              onChangeText={setText}
              multiline
              numberOfLines={3}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!text.trim() || sending}
              activeOpacity={0.8}
            >
              {sending
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.sendBtnText}>Skicka till all personal</Text>}
            </TouchableOpacity>
          </View>

          {/* Sent messages */}
          {loading ? (
            <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
          ) : messages.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>💬</Text>
              <Text style={styles.emptyTitle}>Inga meddelanden skickade</Text>
            </View>
          ) : (
            <>
              <Text style={styles.sectionTitle}>Skickade meddelanden</Text>
              {messages.map(m => (
                <View key={m.id} style={styles.messageCard}>
                  <Text style={styles.messageContent}>{m.content}</Text>
                  <Text style={styles.messageTime}>{formatTime(m.created_at)}</Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  flex: { flex: 1 },
  container: { padding: 20, paddingBottom: 40 },

  composeCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  composeTitle: { fontSize: 16, fontWeight: '800', color: Colors.textPrimary },
  composeSubtitle: { fontSize: 12, color: Colors.textMuted, marginBottom: 4 },
  textInput: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.textPrimary,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  sendBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  sectionTitle: { fontSize: 13, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 },

  emptyBox: { alignItems: 'center', paddingVertical: 32, gap: 8, backgroundColor: Colors.card, borderRadius: 16 },
  emptyIcon: { fontSize: 32 },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: Colors.textMuted },

  messageCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 6,
  },
  messageContent: { fontSize: 14, color: Colors.textPrimary, lineHeight: 20 },
  messageTime: { fontSize: 11, color: Colors.textMuted },
});
