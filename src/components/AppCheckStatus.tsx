import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import appCheck from '@react-native-firebase/app-check';

export default function AppCheckStatus() {
  const [status, setStatus] = useState<{
    initialized: boolean;
    hasToken: boolean;
    error: string | null;
  }>({
    initialized: false,
    hasToken: false,
    error: null,
  });
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const { token } = await appCheck().getToken(true);
        setStatus({
          initialized: true,
          hasToken: !!token && token.length > 0,
          error: null,
        });
      } catch (error) {
        setStatus({
          initialized: true,
          hasToken: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    };

    checkStatus();
  }, []);

  // Only show in development mode
  if (!__DEV__ || !visible) return null;

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={() => setVisible(false)}
    >
      <Text style={styles.title}>App Check Status</Text>
      <Text style={[styles.status, status.hasToken ? styles.success : styles.error]}>
        {status.hasToken ? '✅ Active' : '❌ Failed'}
      </Text>
      {status.error && (
        <Text style={styles.errorText} numberOfLines={2}>
          {status.error}
        </Text>
      )}
      <Text style={styles.hint}>(Tap to dismiss)</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    right: 10,
    padding: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    maxWidth: 200,
    zIndex: 9999,
  },
  title: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  status: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  success: {
    color: '#0f0',
  },
  error: {
    color: '#f00',
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 10,
    marginTop: 4,
  },
  hint: {
    color: '#666',
    fontSize: 9,
    marginTop: 6,
    fontStyle: 'italic',
  },
});
