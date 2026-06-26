import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { ImageBackground } from 'react-native';
import { LogoInline } from '../../components/ui/Logo';
import { Colors } from '../../constants/colors';

const TAB_BAR = {
  backgroundColor: Colors.primary,
  borderTopWidth: 1,
  borderTopColor: Colors.primaryLight,
  height: 62,
  paddingBottom: 8,
  paddingTop: 4,
};

export default function StaffLayout() {
  return (
    <ImageBackground
      source={require('../../../assets/images/hero-bg.jpg')}
      style={{ flex: 1 }}
      imageStyle={{ opacity: 0.12 }}
    >
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700', letterSpacing: 0.3 },
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: 'rgba(255,255,255,0.35)',
        tabBarStyle: TAB_BAR,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600', letterSpacing: 0.3 },
        contentStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          headerTitle: () => <LogoInline />,
          headerTitleAlign: 'left',
          tabBarLabel: 'Uppdrag',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="availability"
        options={{
          title: 'Tillgänglighet',
          tabBarLabel: 'Kalender',
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="my-bookings"
        options={{
          title: 'Mina pass',
          tabBarLabel: 'Mina pass',
          tabBarIcon: ({ color, size }) => <Ionicons name="briefcase-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Meddelanden',
          tabBarLabel: 'Chatt',
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubble-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
    </ImageBackground>
  );
}
