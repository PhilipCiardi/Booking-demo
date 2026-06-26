import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../../constants/colors';

interface StarRatingProps {
  value: number;
  onChange?: (v: number) => void;
  size?: number;
}

export function StarRating({ value, onChange, size = 22 }: StarRatingProps) {
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map(i =>
        onChange ? (
          <TouchableOpacity key={i} onPress={() => onChange(i)} hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}>
            <Text style={{ fontSize: size, color: i <= value ? Colors.accent : Colors.border }}>★</Text>
          </TouchableOpacity>
        ) : (
          <Text key={i} style={{ fontSize: size, color: i <= value ? Colors.accent : Colors.border }}>★</Text>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2 },
});
