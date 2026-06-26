import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface DateInputProps {
  label?: string;
  value: string;
  onChange: (date: string) => void;
  error?: string;
}

export function DateInput({ label, value, onChange, error }: DateInputProps) {
  const [show, setShow] = useState(false);
  const date = value ? new Date(value) : new Date();

  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TouchableOpacity
        style={[styles.inputRow, error ? styles.inputError : null]}
        onPress={() => setShow(true)}
        activeOpacity={0.8}
      >
        <Text style={value ? styles.dateText : styles.placeholder}>
          {value || 'Välj datum'}
        </Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={date}
          mode="date"
          display="default"
          onChange={(_event, selectedDate) => {
            setShow(false);
            if (selectedDate) {
              onChange(selectedDate.toISOString().split('T')[0]);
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
  dateText: { fontSize: 15, color: '#111827' },
  placeholder: { fontSize: 15, color: '#9ca3af' },
  errorText: { marginTop: 4, fontSize: 12, color: '#ef4444' },
});
