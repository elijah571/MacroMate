import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import {
  useAdminStatsQuery,
  useAdminUsersQuery,
  useAdminSuspendMutation,
  useAdminReactivateMutation,
  useAdminResetPasswordMutation,
  type AdminUser,
} from '../services/api';
import { ErrorState, LoadingState } from '../components/ScreenStates';

export default function AdminScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useAdminStatsQuery();
  const { data: users, isFetching: usersFetching } = useAdminUsersQuery(search ? { search } : undefined);
  const [suspend, { isLoading: suspending }] = useAdminSuspendMutation();
  const [reactivate, { isLoading: reactivating }] = useAdminReactivateMutation();
  const [resetPassword, { isLoading: resetting }] = useAdminResetPasswordMutation();
  // Shown once, right after a reset. The server keeps only a hash.
  const [issued, setIssued] = useState<{ userId: string; password: string } | null>(null);
  const busy = suspending || reactivating || resetting;

  async function changeStatus(id: string, action: 'suspend' | 'reactivate') {
    if (busy) return; // ignore double taps while a status change is in flight
    try {
      if (action === 'suspend') await suspend(id).unwrap();
      else await reactivate(id).unwrap();
    } catch {
      Alert.alert('Could not update account', 'The user status was not changed. Please try again.');
    }
  }

  function confirmReset(user: AdminUser) {
    Alert.alert('Reset password', `Give ${user.name} a temporary password? They will be logged out everywhere.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          try {
            const { temporaryPassword } = await resetPassword(user.id).unwrap();
            setIssued({ userId: user.id, password: temporaryPassword });
          } catch {
            Alert.alert('Could not reset password', 'Nothing was changed. Please try again.');
          }
        },
      },
    ]);
  }

  if (statsLoading && !stats) return <LoadingState label="Loading admin dashboard…" />;
  if (statsError && !stats) return <ErrorState label="Could not load the admin dashboard." onRetry={() => void refetchStats()} />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Admin</Text>
      </View>

      {stats && (
        <View style={styles.statsGrid}>
          <Stat label="Users" value={stats.users.total} />
          <Stat label="Suspended" value={stats.users.suspended} />
          <Stat label="Admins" value={stats.users.admins} />
          <Stat label="Custom meals" value={stats.meals.custom} />
          <Stat label="Diary entries" value={stats.diary.totalEntries} />
          <Stat label="Active today" value={stats.activity.activeUsersToday} />
          <Stat label="Active / week" value={stats.activity.activeUsersThisWeek} />
        </View>
      )}

      <Text style={styles.sectionTitle}>Users</Text>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={COLORS.iconMuted} />
        <TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search by name or email" autoCapitalize="none" />
      </View>

      {usersFetching && !users ? (
        <Text style={styles.userEmail}>Loading users…</Text>
      ) : users && users.items.length === 0 ? (
        <Text style={styles.userEmail}>No users match “{search}”.</Text>
      ) : null}
      {users?.items.map((u) => (
        <View key={u.id} style={styles.userRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{u.name} {u.role === 'admin' ? '· admin' : ''}</Text>
            <Text style={styles.userEmail}>{u.email}</Text>
            <Text style={[styles.userStatus, u.status !== 'active' && { color: COLORS.danger }]}>{u.status}</Text>
            {u.role !== 'admin' && (
              <Pressable disabled={busy} onPress={() => confirmReset(u)}>
                <Text style={styles.resetText}>Reset password</Text>
              </Pressable>
            )}
            {issued?.userId === u.id && (
              <View style={styles.issued}>
                <Text style={styles.userEmail}>Temporary password (shown once)</Text>
                <Text style={styles.issuedPassword} selectable>{issued.password}</Text>
                <View style={styles.issuedActions}>
                  <Pressable onPress={() => void Share.share({ message: issued.password }).catch(() => undefined)}>
                    <Text style={styles.resetText}>Share</Text>
                  </Pressable>
                  <Pressable onPress={() => setIssued(null)}><Text style={styles.resetText}>Hide</Text></Pressable>
                </View>
              </View>
            )}
          </View>
          {u.status === 'suspended' ? (
            <Pressable style={[styles.reactivateBtn, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => void changeStatus(u.id, 'reactivate')}>
              <Text style={styles.reactivateText}>Reactivate</Text>
            </Pressable>
          ) : (
            <Pressable style={[styles.suspendBtn, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => void changeStatus(u.id, 'suspend')}>
              <Text style={styles.suspendText}>Suspend</Text>
            </Pressable>
          )}
        </View>
      ))}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { backgroundColor: COLORS.surface, width: '47%', padding: 16, borderRadius: 14 },
  statValue: { fontSize: 22, fontWeight: 'bold', color: COLORS.textStrong },
  statLabel: { fontSize: 12, color: COLORS.textTertiary, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginTop: 26, marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: COLORS.searchBorder, marginBottom: 14 },
  searchInput: { flex: 1, paddingVertical: 12, color: COLORS.searchText },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, padding: 14, borderRadius: 12, marginBottom: 10 },
  userName: { fontSize: 15, fontWeight: '700', color: COLORS.textStrong },
  userEmail: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  userStatus: { fontSize: 11, color: COLORS.success, marginTop: 4, textTransform: 'capitalize' },
  resetText: { color: COLORS.primary, fontWeight: '700', fontSize: 13, paddingVertical: 8 },
  issued: { backgroundColor: COLORS.surfaceSoft, borderRadius: 10, padding: 12, marginTop: 4 },
  issuedPassword: { fontSize: 18, fontWeight: '700', color: COLORS.textStrong, marginTop: 4, letterSpacing: 1 },
  issuedActions: { flexDirection: 'row', gap: 20 },
  suspendBtn: { backgroundColor: COLORS.dangerLight, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  suspendText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
  reactivateBtn: { backgroundColor: COLORS.surfaceSoft, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  reactivateText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
});
