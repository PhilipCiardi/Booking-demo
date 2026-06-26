import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerPushToken(userId: string): Promise<void> {
  if (!Device.isDevice || Platform.OS === 'web') return;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const { data: token } = await Notifications.getExpoPushTokenAsync();
  if (!token) return;

  await supabase.from('profiles').update({ push_token: token }).eq('id', userId);
}

interface PushPayload {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

async function sendPush(payload: PushPayload | PushPayload[]): Promise<void> {
  const messages = Array.isArray(payload) ? payload : [payload];
  const valid = messages.filter(m => m.to && m.to.startsWith('ExponentPushToken'));
  if (valid.length === 0) return;

  await fetch('https://exp.host/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(valid.length === 1 ? valid[0] : valid),
  });
}

export async function notifyAllStaff(title: string, body: string): Promise<void> {
  const { data } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('role', 'staff')
    .not('push_token', 'is', null);

  if (!data?.length) return;

  const messages = data
    .filter(p => p.push_token)
    .map(p => ({ to: p.push_token as string, title, body }));

  await sendPush(messages);
}

export async function notifyAllAdmins(title: string, body: string): Promise<void> {
  const { data } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('role', 'admin')
    .not('push_token', 'is', null);

  if (!data?.length) return;

  const messages = data
    .filter(p => p.push_token)
    .map(p => ({ to: p.push_token as string, title, body }));

  await sendPush(messages);
}

export async function notifyUser(userId: string, title: string, body: string): Promise<void> {
  const { data } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', userId)
    .single();

  if (!data?.push_token) return;
  await sendPush({ to: data.push_token, title, body });
}
