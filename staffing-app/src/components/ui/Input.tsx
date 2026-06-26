import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../../constants/colors';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  secureToggle?: boolean;
}

export function Input({ label, error, secureToggle, style, multiline, ...props }: InputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[
        styles.inputRow,
        error && styles.inputError,
        multiline && styles.inputMultiline,
      ]}>
        <TextInput
          style={[styles.input, multiline && styles.inputMultilineText, style]}
          placeholderTextColor={Colors.textMuted}
          secureTextEntry={secureToggle && !showPassword}
          autoCapitalize="none"
          multiline={multiline}
          {...props}
        />
        {secureToggle && (
          <TouchableOpacity onPress={() => setShowPassword(v => !v)} style={styles.toggle}>
            <Text style={styles.toggleText}>{showPassword ? 'Dölj' : 'Visa'}</Text>
          </TouchableOpacity>
        )}
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 50,
  },
  inputMultiline: {
    height: undefined,
    minHeight: 100,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  inputMultilineText: {
    textAlignVertical: 'top',
    minHeight: 80,
  },
  inputError: { borderColor: Colors.error },
  input: { flex: 1, fontSize: 15, color: Colors.textPrimary },
  toggle: { paddingLeft: 8 },
  toggleText: { fontSize: 13, color: Colors.textSecondary },
  errorText: { marginTop: 4, fontSize: 12, color: Colors.error },
});
