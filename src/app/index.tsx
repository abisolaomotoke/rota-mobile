import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { FeedList } from "../components/FeedList";
import { getShifts, getTeams, login } from "../lib/api";
import { colors, radius, shadows, spacing, typography } from "../theme";

type Team = { id: string; name: string; role: string };
type Shift = { id: string; startsAt: string; endsAt: string };

export default function HomeScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [userName, setUserName] = useState("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [selected, setSelected] = useState<Team | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [tab, setTab] = useState<"shifts" | "activity">("shifts");

  async function handleLogin() {
    setError("");
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      setUserName(user.name);
      setTeams(await getTeams());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function openTeam(team: Team) {
    setError("");
    setLoading(true);
    try {
      setShifts(await getShifts(team.id));
      setSelected(team);
      setTab("shifts");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  // Screen 3: the shifts and activity of one team
  if (selected) {
    return (
      <View style={styles.container}>
        <Pressable
          onPress={() => setSelected(null)}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back to teams"
        >
          <Text style={styles.link}>Back to teams</Text>
        </Pressable>
        <Text style={styles.title}>{selected.name}</Text>
        <View style={styles.tabs}>
          {(["shifts", "activity"] as const).map((name) => (
            <Pressable
              key={name}
              onPress={() => setTab(name)}
              style={[styles.tab, tab === name && styles.tabActive]}
              accessibilityRole="button"
              accessibilityLabel={name === "shifts" ? "Show shifts" : "Show activity"}
            >
              <Text style={[styles.tabText, tab === name && styles.tabTextActive]}>
                {name === "shifts" ? "Shifts" : "Activity"}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.listArea}>
          {tab === "shifts" ? (
            <FlatList
              data={shifts}
              keyExtractor={(s) => s.id}
              ListEmptyComponent={<Text style={styles.body}>No shifts yet.</Text>}
              renderItem={({ item }) => (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {new Date(item.startsAt).toLocaleString()}
                  </Text>
                  <Text style={styles.cardSub}>
                    until {new Date(item.endsAt).toLocaleString()}
                  </Text>
                </View>
              )}
            />
          ) : (
            <FeedList teamId={selected.id} />
          )}
        </View>
      </View>
    );
  }

  // Screen 2: my teams
  if (userName) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Hello, {userName}</Text>
        <Text style={styles.body}>Your teams</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? (
          <ActivityIndicator style={{ marginTop: spacing.md }} color={colors.primary} />
        ) : null}
        <FlatList
          data={teams}
          keyExtractor={(t) => t.id}
          ListEmptyComponent={<Text style={styles.body}>No teams yet.</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => openTeam(item)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.name}`}
            >
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.cardSub}>{item.role}</Text>
            </Pressable>
          )}
        />
      </View>
    );
  }

  // Screen 1: login
  return (
    <View style={styles.container}>
      <Text style={styles.display}>Rota</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={colors.onSurfaceVariant}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        accessibilityLabel="Email"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={colors.onSurfaceVariant}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        accessibilityLabel="Password"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleLogin}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel="Log in"
      >
        {loading ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={styles.buttonText}>Log in</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    paddingTop: spacing.xl * 2,
    backgroundColor: colors.surface,
  },
  display: {
    ...typography.displayMedium,
    color: colors.primary,
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.headlineLarge,
    color: colors.primary,
    marginBottom: spacing.md,
  },
  body: { ...typography.bodyLarge, color: colors.onSurface },
  link: { ...typography.labelLarge, color: colors.secondary },
  backButton: { minHeight: 44, justifyContent: "center", marginBottom: spacing.sm },
  tabs: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  tab: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceVariant,
  },
  tabActive: { backgroundColor: colors.primary },
  tabText: { ...typography.labelLarge, color: colors.onSurface },
  tabTextActive: { color: colors.onPrimary },
  listArea: { flex: 1 },
  card: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    ...shadows.small,
  },
  cardTitle: { ...typography.titleLarge, color: colors.onSurface },
  cardSub: {
    ...typography.bodyMedium,
    color: colors.onSurfaceVariant,
    marginTop: spacing.xs,
  },
  input: {
    ...typography.bodyLarge,
    borderWidth: 1,
    borderColor: colors.onSurfaceVariant,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    color: colors.onSurface,
  },
  error: {
    ...typography.bodyMedium,
    color: colors.error,
    marginVertical: spacing.sm,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { ...typography.button, color: colors.onPrimary },
});