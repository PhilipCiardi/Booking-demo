import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface DateInputProps {
  label?: string;
  value: string;
  onChange: (date: string) => void;
  error?: string;
}

export function DateInput({ label, value, onChange, error }: DateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function openPicker() {
    try { inputRef.current?.showPicker(); } catch {}
  }

  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <div onClick={openPicker} style={containerStyle(!!error)}>
        <input
          ref={inputRef}
          type="date"
          value={value}
          onChange={e => onChange(e.target.value)}
          style={inputStyle}
        />
      </div>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

function containerStyle(hasError: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    border: `1.5px solid ${hasError ? '#ef4444' : '#e5e7eb'}`,
    borderRadius: 10,
    paddingLeft: 14,
    paddingRight: 14,
    height: 50,
    cursor: 'pointer',
    boxSizing: 'border-box',
  };
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  width: '100%',
  border: 'none',
  background: 'transparent',
  fontSize: 15,
  color: '#111827',
  outline: 'none',
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  errorText: { marginTop: 4, fontSize: 12, color: '#ef4444' },
});
