import { Asset } from 'expo-asset';
import React, { useEffect, useState } from 'react';
import { ImageBackground, Platform, StyleSheet, View } from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  children: React.ReactNode;
  edges?: Edge[];
};

const heroModule = require('../../../assets/images/hero-bg.jpg');

function WebScreen({ children, edges = ['bottom'] }: Props) {
  const [bgUri, setBgUri] = useState<string>('');

  useEffect(() => {
    const asset = Asset.fromModule(heroModule);
    if (asset.uri) {
      setBgUri(asset.uri);
    } else {
      asset.downloadAsync().then(() => {
        setBgUri(asset.localUri ?? asset.uri ?? '');
      });
    }
  }, []);

  const webBg = bgUri
    ? ({
        backgroundImage: `url("${bgUri}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center 65%',
        backgroundRepeat: 'no-repeat',
      } as any)
    : {};

  return (
    <View style={[styles.root, webBg]}>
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
    <ImageBackground
      source={heroModule}
      style={styles.root}
      imageStyle={styles.bgImage}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safe} edges={edges}>
        {children}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bgImage: {},
  safe: { flex: 1, backgroundColor: 'transparent' },
});
