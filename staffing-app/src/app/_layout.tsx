import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { Slot, router, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '../context/AuthContext';

function RootRedirect() {
  const { session, role, loading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const segmentList = segments as string[];
    const inAuth = segments[0] === '(auth)';
    const isPublicRoute = inAuth || segmentList[0] === 'boka' || segmentList.length === 0;
    const isResettingPassword = inAuth && (segments[1] as string) === 'reset-password';

    if (isResettingPassword) return;

    if (!session) {
      if (!isPublicRoute) router.replace('/(auth)/login');
      return;
    }

    if (!role) return;

    const roleRoutes: Record<string, string> = {
      admin: '/(admin)/dashboard',
      staff: '/(staff)/dashboard',
      customer: '/(customer)/dashboard',
    };

    const target = roleRoutes[role];
    if (target && !segments[0]?.startsWith(`(${role})`)) {
      router.replace(target as any);
    }
  }, [session, role, loading, segments]);

  return <Slot />;
}

export default function RootLayout() {
  useFonts({
    ...Ionicons.font,
  });

  return (
    <AuthProvider>
      <RootRedirect />
    </AuthProvider>
  );
}
