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
import { ShiftList } from "../components/ShiftList";
import { SwapRequests } from "../components/SwapRequests";
import { getTeams, login } from "../lib/api";
import { useSession } from "../store/session";
import { colors, radius, shadows, spacing, typography } from "../theme";

type Team = { id: string; name: string; role: string };

export default function HomeScreen() {
  // CLIENT STATE: what only the app knows (who I am, which team is open)
  const userId = useSession((s) => s.userId);
  const userName = useSession((s) => s.userName);
  const selected = useSession((s) => s.selectedTeam);
  const setUser = useSession((s) => s.setUser);
  const selectTeam = useSession((s) => s.selectTeam);

  // Small screen-only state: the login form and which tab is open
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [tab, setTab] = useState<"shifts" | "activity" | "requests">("shifts");

  async function handleLogin() {
    setError("");
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      setUser(user.id, user.name);
      setTeams(await getTeams());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function openTeam(team: Team) {
    setTab("shifts");
    selectTeam(team);
  }

  // Screen 3: the shifts and activity of one team
  if (selected) {
    // Only owners and managers see the Requests tab
    const canManage = selected.role === "OWNER" || selected.role === "MANAGER";
    const tabNames: ("shifts" | "activity" | "requests")[] = canManage
      ? ["shifts", "activity", "requests"]
      : ["shifts", "activity"];
    const tabLabels = { shifts: "Shifts", activity: "Activity", requests: "Requests" };
    return (
      <View style={styles.container}>
        <Pressable
          onPress={() => selectTeam(null)}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back to teams"
        >
          <Text style={styles.link}>Back to teams</Text>
        </Pressable>
        <Text style={styles.title}>{selected.name}</Text>
        <View style={styles.tabs}>
          {tabNames.map((name) => (
            <Pressable
              key={name}
              onPress={() => setTab(name)}
              style={[styles.tab, tab === name && styles.tabActive]}
              accessibilityRole="button"
              accessibilityLabel={`Show ${tabLabels[name].toLowerCase()}`}
            >
              <Text style={[styles.tabText, tab === name && styles.tabTextActive]}>
                {tabLabels[name]}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.listArea}>
          {tab === "shifts" ? (
            <ShiftList teamId={selected.id} userId={userId} />
          ) : tab === "requests" ? (
            <SwapRequests teamId={selected.id} />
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