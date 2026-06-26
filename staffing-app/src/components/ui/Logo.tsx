import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../constants/colors';

interface LogoProps {
  theme?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: { star: 14, nordic: 18, servering: 9,  line: 14, gap: 2 },
  md: { star: 20, nordic: 28, servering: 12, line: 20, gap: 3 },
  lg: { star: 28, nordic: 40, servering: 16, line: 28, gap: 4 },
};

export function Logo({ theme = 'dark', size = 'md' }: LogoProps) {
  const s = SIZES[size];
  const textColor = theme === 'dark' ? '#FFFFFF' : Colors.primary;

  return (
    <View style={styles.wrap}>
      <Text style={{ color: Colors.accent, fontSize: s.star, lineHeight: s.star * 1.2 }}>✦</Text>
      <Text style={[styles.nordic, { color: textColor, fontSize: s.nordic }]}>
        NORDIC
      </Text>
      <View style={styles.serveRow}>
        <View style={[styles.line, { width: s.line, backgroundColor: Colors.accent }]} />
        <Text style={[styles.servering, { color: Colors.accent, fontSize: s.servering }]}>
          SERVERING
        </Text>
        <View style={[styles.line, { width: s.line, backgroundColor: Colors.accent }]} />
      </View>
    </View>
  );
}

/** Compact horizontal version for tab-bar headers */
export function LogoInline({ tintColor = '#fff' }: { tintColor?: string }) {
  return (
    <View style={styles.inlineWrap}>
      <Text style={[styles.inlineStar, { color: Colors.accent }]}>✦</Text>
      <View>
        <Text style={[styles.inlineNordic, { color: tintColor }]}>NORDIC</Text>
        <Text style={styles.inlineServering}>SERVERING</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 2 },
  nordic: {
    fontWeight: '900',
    letterSpacing: 6,
    lineHeight: 44,
    includeFontPadding: false,
  },
  serveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  line: { height: 1 },
  servering: { fontWeight: '700', letterSpacing: 4 },

  // Inline
  inlineWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineStar: { fontSize: 16 },
  inlineNordic: { fontSize: 13, fontWeight: '900', letterSpacing: 3, lineHeight: 15 },
  inlineServering: { fontSize: 7.5, fontWeight: '700', letterSpacing: 2.5, color: Colors.accent, lineHeight: 10 },
});
