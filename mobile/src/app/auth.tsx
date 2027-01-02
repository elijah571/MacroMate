import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AuthScreen, Notice, PasswordField, PrimaryButton, TextButton, TextField } from '../components/AuthForm';
import { COLORS } from '../../constants/theme';
import { useVisitKey } from '../hooks/useVisitKey';
import { useFeaturesQuery, useLoginMutation, useRegisterMutation, useSendVerificationCodeMutation } from '../services/api';
import { errorMessage, passwordProblem } from '../services/errors';
import { setJustSignedUp } from '../services/signUpFlow';

export default function AuthRoute() {
  const { mode, reset, email } = useLocalSearchParams<{ mode?: string; reset?: string; email?: string }>();
  const visit = useVisitKey();
  return <AuthForm key={`${mode ?? 'login'}-${email ?? ''}-${visit}`} startWithSignUp={mode === 'register'} wasReset={reset === '1'} startEmail={email ?? ''} />;
}

function AuthForm({ startWithSignUp, wasReset, startEmail }: { startWithSignUp: boolean; wasReset: boolean; startEmail: string }) {
  const router = useRouter();
  const [signingUp, setSigningUp] = useState(startWithSignUp);
  const [name, setName] = useState('');
  const [email, setEmail] = useState(startEmail);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [login, loginState] = useLoginMutation();
  const [register, registerState] = useRegisterMutation();
  const [sendCode] = useSendVerificationCodeMutation();
  const { data: features } = useFeaturesQuery();
  const busy = loginState.isLoading || registerState.isLoading;

  // The root layout moves on to Home, or to "Verify your email", once the account loads.
  async function submit() {
    const address = email.trim();
    const issue = signingUp && !name.trim() ? 'Enter your name.'
      : !address ? 'Enter your email address.'
      : signingUp ? passwordProblem(password, again)
      : password ? null : 'Enter your password.';
    setProblem(issue);
    if (issue) return;
    try {
      if (signingUp) {
        setJustSignedUp(true);
        await register({ name: name.trim(), email: address, password, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }).unwrap();
        void sendCode({ email: address });
      } else {
        await login({ email: address, password }).unwrap();
      }
    } catch (error) {
      setJustSignedUp(false);
      setProblem(errorMessage(error));
    }
  }

  function switchMode() {
    setSigningUp(!signingUp);
    setPassword('');
    setAgain('');
    setProblem(null);
  }

  return (
    <AuthScreen
      title={signingUp ? 'Create your account' : 'Welcome back'}
      intro={signingUp ? 'Your meals, water and weight, on your phone and on the web.' : 'Log in to see how your day is going.'}
      onBack={() => router.replace('/welcome')}
    >
      {wasReset && !signingUp && !problem ? <Notice tone="ok" text="Password changed. Log in with the new one." /> : null}
      <Notice text={problem} />
      {signingUp ? <TextField label="Name" icon="person-outline" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" maxLength={100} /> : null}
      <TextField label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <PasswordField label="Password" isNew={signingUp} value={password} onChangeText={setPassword} placeholder={signingUp ? 'At least 8 characters' : undefined} onSubmitEditing={signingUp ? undefined : () => void submit()} />
      {signingUp ? <PasswordField label="Password again" isNew value={again} onChangeText={setAgain} onSubmitEditing={() => void submit()} /> : null}
      {!signingUp && features?.email ? (
        <View style={styles.forgot}>
          <TextButton label="Forgot password?" onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim() } })} />
        </View>
      ) : null}
      <PrimaryButton label={signingUp ? 'Create account' : 'Log in'} busyLabel={signingUp ? 'Creating your account…' : 'Logging in…'} busy={busy} onPress={() => void submit()} />
      <View style={styles.switch}>
        <Text style={styles.switchText}>{signingUp ? 'Already have an account?' : 'New to Macro?'}</Text>
        <TextButton label={signingUp ? 'Log in' : 'Create an account'} onPress={switchMode} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignItems: 'flex-end', marginVertical: -10 },
  switch: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 },
  switchText: { color: COLORS.textMedium, fontSize: 15 },
});
