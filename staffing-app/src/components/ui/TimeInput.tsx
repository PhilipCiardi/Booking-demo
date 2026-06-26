import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface TimeInputProps {
  label?: string;
  value: string;
  onChange: (time: string) => void;
  error?: string;
  optional?: boolean;
}

export function TimeInput({ label, value, onChange, error, optional }: TimeInputProps) {
  const [show, setShow] = useState(false);

  const toDate = (t: string) => {
    const [h, m] = t ? t.split(':').map(Number) : [12, 0];
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  };

  return (
    <View style={styles.wrapper}>
      {label && (
        <Text style={styles.label}>
          {label}{optional && <Text style={styles.optional}> (valfritt)</Text>}
        </Text>
      )}
      <TouchableOpacity
        style={[styles.inputRow, error ? styles.inputError : null]}
        onPress={() => setShow(true)}
        activeOpacity={0.8}
      >
        <Text style={value ? styles.timeText : styles.placeholder}>
          {value || 'Välj tid'}
        </Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={toDate(value)}
          mode="time"
          is24Hour
          display="default"
          onChange={(_event, selectedDate) => {
            setShow(false);
            if (selectedDate) {
              const h = String(selectedDate.getHours()).padStart(2, '0');
              const m = String(selectedDate.getMinutes()).padStart(2, '0');
              onChange(`${h}:${m}`);
            }
          }}
        />
      )}
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  optional: { fontSize: 13, color: '#9ca3af', fontWeight: '400' },
  inputRow: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 50,
    justifyContent: 'center',
  },
  inputError: { borderColor: '#ef4444' },
  timeText: { fontSize: 15, color: '#111827' },
  placeholder: { fontSize: 15, color: '#9ca3af' },
  errorText: { marginTop: 4, fontSize: 12, color: '#ef4444' },
});
