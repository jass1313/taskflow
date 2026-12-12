import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText, Field } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';

/** Combined login / sign-up screen. */
export default function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';

  async function submit() {
    setError(null);
    if (!email || !password || (isRegister && !fullName)) {
      setError('Please fill in all fields.');
      return;
    }
    if (isRegister && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      if (isRegister) await register(fullName, email, password);
      else await login(email, password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>
          <Text style={styles.logo}>✓ TaskFlow</Text>
          <Text style={styles.subtitle}>{isRegister ? 'Create your account' : 'Welcome back'}</Text>

          {isRegister && <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Ada Lovelace" />}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder={isRegister ? 'At least 8 characters' : '••••••••'}
            secureTextEntry
            onSubmitEditing={submit}
          />

          <ErrorText message={error} />
          <Button title={isRegister ? 'Sign up' : 'Log in'} onPress={submit} loading={busy} />
          <Button
            variant="ghost"
            style={{ marginTop: 8 }}
            title={isRegister ? 'Already have an account? Log in' : "New here? Create an account"}
            onPress={() => {
              setMode(isRegister ? 'login' : 'register');
              setError(null);
            }}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  inner: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  logo: { fontSize: 32, fontWeight: '800', color: colors.primary, textAlign: 'center' },
  subtitle: { fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 6, marginBottom: 28 },
});
