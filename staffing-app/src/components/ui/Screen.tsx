import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ImageBackground, Platform, StyleSheet, View } from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';

type Props = {
  children: React.ReactNode;
  edges?: Edge[];
};

const heroModule = require('../../../assets/images/hero-bg.jpg');

const OVERLAY_COLORS = ['rgba(13,27,42,0.88)', 'rgba(13,27,42,0.94)'] as const;

function Overlay() {
  return (
    <LinearGradient
      colors={OVERLAY_COLORS}
      style={StyleSheet.absoluteFill}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    />
  );
}

function WebScreen({ children, edges = ['bottom'] }: Props) {
  const [bgUri, setBgUri] = useState('');

  useEffect(() => {
    const asset = Asset.fromModule(heroModule);
    if (asset.uri) {
      setBgUri(asset.uri);
    } else {
      asset.downloadAsync().then(() => setBgUri(asset.localUri ?? asset.uri ?? ''));
    }
  }, []);

  const webBg = bgUri
    ? ({
        backgroundImage: `url("${bgUri}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center 65%',
        backgroundRepeat: 'no-repeat',
      } as any)
    : null;

  return (
    <View style={[styles.root, webBg]}>
      <Overlay />
      <SafeAreaView style={styles.safe} edges={edges}>
        {children}
      </SafeAreaView>
    </View>
  );
}

export function Screen({ children, edges = ['bottom'] }: Props) {
  if (Platform.OS === 'web') {
    return <WebScreen edges={edges}>{children}</WebScreen>;
  }

  return (
    <ImageBackground source={heroModule} style={styles.root} resizeMode="cover">
      <Overlay />
      <SafeAreaView style={styles.safe} edges={edges}>
        {children}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.primary },
  safe: { flex: 1, backgroundColor: 'transparent' },
});
