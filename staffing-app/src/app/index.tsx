import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';
import React from 'react';
import { ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo } from '../components/ui/Logo';
import { Colors } from '../constants/colors';

const heroModule = require('../../assets/images/hero-bg.jpg');

const EVENT_TYPES = [
  { label: 'Bröllop', icon: '💍', colors: ['rgba(59,47,30,0.35)', 'rgba(107,79,42,0.85)'] as const },
  { label: 'Fest', icon: '🎉', colors: ['rgba(30,42,59,0.35)', 'rgba(42,74,107,0.85)'] as const },
  { label: 'Företagsevent', icon: '🏢', colors: ['rgba(30,30,46,0.35)', 'rgba(46,46,74,0.85)'] as const },
  { label: 'Gala', icon: '🥂', colors: ['rgba(46,30,42,0.35)', 'rgba(74,42,62,0.85)'] as const },
];

export default function LandingScreen() {
  function goToBooking(eventType: string) {
    router.push({ pathname: '/boka', params: { eventType } } as any);
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <View style={styles.hero}>
          <Logo theme="dark" size="lg" />
          <Text style={styles.tagline}>Professionell personal till ditt event</Text>
        </View>

        <View style={styles.grid}>
          {EVENT_TYPES.map(item => (
            <TouchableOpacity
              key={item.label}
              style={styles.tile}
              onPress={() => goToBooking(item.label)}
              activeOpacity={0.85}
            >
              <ImageBackground source={heroModule} style={styles.tileBg} resizeMode="cover">
                <LinearGradient colors={item.colors} style={styles.tileOverlay}>
                  <Text style={styles.tileIcon}>{item.icon}</Text>
                  <Text style={styles.tileLabel}>{item.label}</Text>
                </LinearGradient>
              </ImageBackground>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => router.push('/boka' as any)}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>Boka personal</Text>
        </TouchableOpacity>

        <Link href="/(auth)/login" style={styles.loginLink}>
          Har du redan ett konto? Logga in
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.primary },
  container: { flexGrow: 1, alignItems: 'center', paddingTop: 48, paddingBottom: 40, paddingHorizontal: 20 },

  hero: { alignItems: 'center', gap: 10, marginBottom: 32 },
  tagline: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    textAlign: 'center',
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 480,
  },
  tile: {
    width: '47%',
    aspectRatio: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  tileBg: { flex: 1 },
  tileOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tileIcon: { fontSize: 38 },
  tileLabel: { color: '#fff', fontWeight: '700', fontSize: 15 },

  primaryBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 40,
    marginTop: 32,
  },
  primaryBtnText: { color: Colors.primary, fontWeight: '800', fontSize: 16 },

  loginLink: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 16,
  },
});
