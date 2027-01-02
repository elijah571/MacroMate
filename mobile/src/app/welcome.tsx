import { useRouter } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/theme';

/** A sample day, drawn the way the app counts it: each meal takes its share. */
const DAY = [
  { name: 'Akara and pap', calories: 420, color: '#F0B900' },
  { name: 'Jollof rice', calories: 680, color: '#7CC79B' },
  { name: 'Roasted plantain', calories: 240, color: '#86BDEA' },
];
const GOAL = 2000;
const LEFT = GOAL - DAY.reduce((sum, meal) => sum + meal.calories, 0);

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]} bounces={false}>
      <View style={styles.brandRow}>
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityLabel="Macro logo" />
        <Text style={styles.brand}>Macro</Text>
      </View>

      <View style={styles.sample} accessible accessibilityLabel={`Example day: ${LEFT} calories left of ${GOAL}`}>
        <Text style={styles.left}><Text style={styles.number}>{LEFT}</Text> kcal left today</Text>
        <View style={styles.tape}>
          {DAY.map((meal) => <View key={meal.name} style={{ flex: meal.calories, backgroundColor: meal.color, borderRadius: 4 }} />)}
          <View style={{ flex: LEFT }} />
        </View>
        {DAY.map((meal) => (
          <View key={meal.name} style={styles.meal}>
            <View style={[styles.dot, { backgroundColor: meal.color }]} />
            <Text style={[styles.mealName, { flex: 1 }]}>{meal.name}</Text>
            <Text style={styles.mealName}>{meal.calories}</Text>
          </View>
        ))}
      </View>

      <View>
        <Text style={styles.title} accessibilityRole="header">Know what is left to eat today</Text>
        <Text style={styles.description}>Log your meals, water and weight. Macro does the counting.</Text>
        <Pressable style={({ pressed }) => [styles.primary, pressed && styles.pressed]} accessibilityRole="button" onPress={() => router.push('/auth?mode=register')}>
          <Text style={styles.primaryText}>Create an account</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.secondary, pressed && styles.pressed]} accessibilityRole="button" onPress={() => router.push('/auth')}>
          <Text style={styles.secondaryText}>Log in</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#075B35' },
  content: { flexGrow: 1, justifyContent: 'space-between', gap: 32, paddingHorizontal: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 13 },
  brand: { color: COLORS.onPrimary, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  sample: { backgroundColor: '#064A2C', borderRadius: 24, padding: 22, gap: 12 },
  left: { color: '#CFE5D8', fontSize: 16 },
  number: { color: '#F0B900', fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  tape: { flexDirection: 'row', gap: 3, height: 44, borderRadius: 10, overflow: 'hidden', backgroundColor: '#0F6A42', marginBottom: 4 },
  meal: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 11, height: 11, borderRadius: 3 },
  mealName: { color: COLORS.onPrimary, fontSize: 15, flexShrink: 1, },
  title: { color: COLORS.onPrimary, fontSize: 36, lineHeight: 41, fontWeight: '800', letterSpacing: -0.8 },
  description: { color: '#CFE5D8', fontSize: 17, lineHeight: 25, marginTop: 12, marginBottom: 26 },
  primary: { minHeight: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0B900', borderRadius: 14 },
  primaryText: { color: COLORS.textStrong, fontSize: 16, fontWeight: '700' },
  secondary: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderColor: '#5FA07F', borderWidth: 1.5, borderRadius: 14, marginTop: 12 },
  secondaryText: { color: COLORS.onPrimary, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
