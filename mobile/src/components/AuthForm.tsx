import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/theme';

const HEADER = '#075B35';
export const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

/** Green header with the form on a sheet below it. Scrolls above the keyboard. */
export function AuthScreen({ title, intro, onBack, children }: { title: string; intro?: ReactNode; onBack?: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <View style={styles.bar}>
            {onBack ? (
              <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Go back">
                <Ionicons name="arrow-back" size={22} color={COLORS.onPrimary} />
              </Pressable>
            ) : <View style={styles.back} />}
            <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityLabel="Macro" />
          </View>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {intro ? <Text style={styles.intro}>{intro}</Text> : null}
        </View>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 28 }]}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = TextInputProps & { label: string; icon: keyof typeof Ionicons.glyphMap };

export function TextField({ label, icon, right, ...input }: FieldProps & { right?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused]}>
        <Ionicons name={icon} size={20} color={focused ? COLORS.primaryDark : COLORS.textSecondary} />
        <TextInput
          {...input}
          style={styles.input}
          accessibilityLabel={label}
          placeholderTextColor={COLORS.textTertiary}
          selectionColor={COLORS.primary}
          underlineColorAndroid="transparent"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {right}
      </View>
    </View>
  );
}

/** A password box with an eye that shows or hides what is typed. */
export function PasswordField({ isNew = false, ...props }: Omit<FieldProps, 'icon' | 'secureTextEntry'> & { isNew?: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      icon="lock-closed-outline"
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={isNew ? 'new-password' : 'current-password'}
      textContentType={isNew ? 'newPassword' : 'password'}
      right={
        <Pressable onPress={() => setVisible(!visible)} style={styles.eye} accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'}>
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={COLORS.textMedium} />
        </Pressable>
      }
    />
  );
}

/** Six boxes drawn over one real input, so paste and code autofill work. */
export function CodeField({ value, onChange, onComplete }: { value: string; onChange: (code: string) => void; onComplete?: (code: string) => void }) {
  const [focused, setFocused] = useState(false);
  function change(text: string) {
    const code = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    onChange(code);
    if (code.length === CODE_LENGTH && code !== value) onComplete?.(code);
  }
  return (
    <View style={styles.field}>
      <Text style={styles.label}>6-digit code</Text>
      <View>
        <View style={styles.code} pointerEvents="none">
          {Array.from({ length: CODE_LENGTH }, (_, i) => {
            const active = focused && i === Math.min(value.length, CODE_LENGTH - 1);
            return (
              <View key={i} style={[styles.digit, value[i] ? styles.digitFilled : null, active && styles.digitActive]}>
                <Text style={styles.digitText}>{value[i] ?? ''}</Text>
              </View>
            );
          })}
        </View>
        <TextInput
          style={styles.codeInput}
          value={value}
          onChangeText={change}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel="6-digit code"
          keyboardType="number-pad"
          inputMode="numeric"
          textContentType="oneTimeCode"
          autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          caretHidden
          autoFocus
        />
      </View>
    </View>
  );
}

/** "Send it again", with the same one-minute wait the server has. */
export function ResendCode({ onSend }: { onSend: () => Promise<boolean> }) {
  const [wait, setWait] = useState(RESEND_SECONDS);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  async function send() {
    setBusy(true);
    if (await onSend()) setWait(RESEND_SECONDS);
    setBusy(false);
  }
  return (
    <View style={styles.resend}>
      <Text style={styles.hint}>No email? Check your spam folder.</Text>
      {wait > 0
        ? <Text style={styles.hint}>Send again in {wait}s</Text>
        : <TextButton label={busy ? 'Sending…' : 'Send it again'} disabled={busy} onPress={() => void send()} />}
    </View>
  );
}

export function PrimaryButton({ label, busyLabel, busy = false, disabled = false, onPress }: { label: string; busyLabel: string; busy?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, (busy || disabled) && styles.buttonOff]}
      disabled={busy || disabled}
      onPress={onPress}
      accessibilityRole="button"
    >
      {busy ? <ActivityIndicator color={COLORS.onPrimary} /> : null}
      <Text style={styles.buttonText}>{busy ? busyLabel : label}</Text>
    </Pressable>
  );
}

export function TextButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={styles.textButton} accessibilityRole="button">
      <Text style={styles.textButtonText}>{label}</Text>
    </Pressable>
  );
}

export function Notice({ text, tone = 'error' }: { text: string | null; tone?: 'error' | 'ok' }) {
  if (!text) return null;
  const error = tone === 'error';
  return (
    <View style={[styles.notice, error ? styles.noticeError : styles.noticeOk]} accessibilityLiveRegion="polite">
      <Ionicons name={error ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={20} color={error ? '#9B2C28' : COLORS.success} />
      <Text style={[styles.noticeText, { color: error ? '#9B2C28' : COLORS.success }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: HEADER },
  scroll: { flexGrow: 1 },
  header: { paddingHorizontal: 24, paddingBottom: 32 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 44, height: 44, borderRadius: 12 },
  title: { color: COLORS.onPrimary, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.5 },
  intro: { color: '#CFE5D8', fontSize: 16, lineHeight: 23, marginTop: 8 },
  sheet: { flexGrow: 1, backgroundColor: COLORS.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 28, gap: 18 },
  field: { gap: 8 },
  label: { color: COLORS.textStrong, fontSize: 14, fontWeight: '600' },
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingLeft: 14, borderWidth: 1.5, borderColor: '#D5DDD7', borderRadius: 14, backgroundColor: COLORS.surface },
  boxFocused: { borderColor: COLORS.primaryDark },
  input: { flex: 1, minWidth: 0, height: 51, paddingVertical: 0, paddingRight: 12, color: COLORS.textStrong, fontSize: 16, includeFontPadding: false, ...Platform.select({ web: { outlineWidth: 0 } as object, default: {} }) },
  eye: { width: 48, height: 51, alignItems: 'center', justifyContent: 'center' },
  code: { flexDirection: 'row', gap: 8 },
  digit: { flex: 1, height: 60, borderRadius: 14, borderWidth: 1.5, borderColor: '#D5DDD7', backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  digitFilled: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  digitActive: { borderColor: COLORS.primaryDark, borderWidth: 2.5 },
  digitText: { fontSize: 26, fontWeight: '700', color: COLORS.textStrong },
  codeInput: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, color: 'transparent', fontSize: 1, backgroundColor: 'transparent', ...Platform.select({ web: { outlineWidth: 0 } as object, default: {} }) },
  resend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44 },
  hint: { color: COLORS.textMedium, fontSize: 14 },
  button: { flexDirection: 'row', gap: 10, minHeight: 54, borderRadius: 14, backgroundColor: COLORS.primaryDark, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  buttonPressed: { backgroundColor: '#27563B' },
  buttonOff: { opacity: 0.6 },
  buttonText: { color: COLORS.onPrimary, fontSize: 16, fontWeight: '700' },
  textButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  textButtonText: { color: COLORS.primaryDark, fontSize: 15, fontWeight: '700' },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 12 },
  noticeError: { backgroundColor: COLORS.dangerLight },
  noticeOk: { backgroundColor: COLORS.primaryLight },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20 },
});
