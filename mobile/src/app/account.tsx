import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDispatch } from 'react-redux';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import {
  api,
  useGetProfileQuery,
  useChangePasswordMutation,
  useDeactivateAccountMutation,
  useDeleteAccountMutation,
} from '../services/api';
import type { AppDispatch } from '../services/store';
import { clearTokens } from '../services/authTokens';
import { ErrorState, LoadingState } from '../components/ScreenStates';

export default function AccountScreen() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { data, isLoading, isError, refetch } = useGetProfileQuery();
  const [deactivate] = useDeactivateAccountMutation();
  const [deleteAccount] = useDeleteAccountMutation();
  const [changePassword, { isLoading: changing }] = useChangePasswordMutation();
  const [password, setPassword] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const profile = data?.profile;

  if (isLoading && !profile) return <LoadingState label="Loading your account…" />;
  if (isError && !profile) return <ErrorState label="Could not load your account." onRetry={() => void refetch()} />;

  async function clearAndExit() {
    await clearTokens();
    dispatch(api.util.resetApiState());
    router.replace('/auth');
  }

  async function onChangePassword() {
    if (!oldPassword || newPassword.length < 8) {
      Alert.alert('Check your passwords', 'Enter your current password and a new one with at least 8 characters.');
      return;
    }
    try {
      await changePassword({ currentPassword: oldPassword, newPassword }).unwrap();
      Alert.alert('Password changed', 'Log in with your new password.');
      await clearAndExit();
    } catch (e) {
      const err = e as { data?: { message?: string } };
      Alert.alert('Could not change password', err.data?.message ?? 'Check your connection and try again.');
    }
  }

  function confirm(kind: 'deactivate' | 'delete') {
    if (!password) {
      Alert.alert('Password required', 'Enter your password to confirm.');
      return;
    }
    const destructive = kind === 'delete';
    Alert.alert(
      destructive ? 'Delete account' : 'Deactivate account',
      destructive
        ? 'This permanently deletes your account and all data. This cannot be undone.'
        : 'Your account will be deactivated and you will be signed out.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: destructive ? 'Delete' : 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              if (destructive) await deleteAccount({ password }).unwrap();
              else await deactivate({ password }).unwrap();
              await clearAndExit();
            } catch (e) {
              const err = e as { data?: { message?: string } };
              Alert.alert('Failed', err.data?.message ?? 'Check your password and try again.');
            }
          },
        },
      ],
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Account</Text>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>Email</Text>
        <Text style={styles.infoValue}>{profile?.email ?? '—'}</Text>
      </View>

      <Text style={styles.sectionTitle}>Change password</Text>
      <TextInput style={styles.input} value={oldPassword} onChangeText={setOldPassword} placeholder="Your current password" placeholderTextColor={COLORS.placeholder} secureTextEntry autoCapitalize="none" />
      <TextInput style={[styles.input, { marginTop: 10 }]} value={newPassword} onChangeText={setNewPassword} placeholder="New password (8 characters minimum)" placeholderTextColor={COLORS.placeholder} secureTextEntry autoCapitalize="none" />
      <Pressable style={[styles.changeBtn, changing && { opacity: 0.6 }]} disabled={changing} onPress={() => void onChangePassword()}>
        <Text style={styles.deleteText}>{changing ? 'Saving…' : 'Change password'}</Text>
      </Pressable>

      <Text style={styles.sectionTitle}>Deactivate or delete</Text>
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Current password" secureTextEntry />

      <Pressable style={styles.deactivateBtn} onPress={() => confirm('deactivate')}>
        <Ionicons name="pause-circle-outline" size={20} color={COLORS.warning} />
        <Text style={styles.deactivateText}>Deactivate account</Text>
      </Pressable>

      <Pressable style={styles.deleteBtn} onPress={() => confirm('delete')}>
        <Ionicons name="trash-outline" size={20} color={COLORS.onPrimary} />
        <Text style={styles.deleteText}>Delete account permanently</Text>
      </Pressable>

      <Text style={styles.note}>Deactivation is reversible by an administrator. Deletion erases all your data and cannot be undone.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  infoCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 18 },
  infoLabel: { fontSize: 12, color: COLORS.textTertiary },
  infoValue: { fontSize: 16, fontWeight: '700', color: COLORS.textStrong, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: COLORS.text, marginTop: 28, marginBottom: 12 },
  input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 12, padding: 14, color: COLORS.textStrong },
  changeBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 12, marginTop: 14, alignItems: 'center' },
  deactivateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: COLORS.surface, padding: 16, borderRadius: 12, marginTop: 24, borderWidth: 1, borderColor: COLORS.warning },
  deactivateText: { color: COLORS.warning, fontWeight: '700' },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: COLORS.danger, padding: 16, borderRadius: 12, marginTop: 14 },
  deleteText: { color: COLORS.onPrimary, fontWeight: '700' },
  note: { fontSize: 12, color: COLORS.textTertiary, marginTop: 18, lineHeight: 18 },
});
