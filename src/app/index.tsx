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
import { getShifts, getTeams, login } from "../lib/api";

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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  // Screen 3: the shifts of one team
  if (selected) {
    return (
      <View style={styles.container}>
        <Pressable onPress={() => setSelected(null)} accessibilityRole="button" accessibilityLabel="Back to teams">
          <Text style={styles.link}>Back to teams</Text>
        </Pressable>
        <Text style={styles.title}>{selected.name}</Text>
        <FlatList
          data={shifts}
          keyExtractor={(s) => s.id}
          ListEmptyComponent={<Text style={styles.text}>No shifts yet.</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.text}>
                {new Date(item.startsAt).toLocaleString()}
              </Text>
              <Text style={styles.textSmall}>
                until {new Date(item.endsAt).toLocaleString()}
              </Text>
            </View>
          )}
        />
      </View>
    );
  }

  // Screen 2: my teams
  if (userName) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Hello, {userName}</Text>
        <Text style={styles.text}>Your teams</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? <ActivityIndicator style={{ marginTop: 16 }} /> : null}
        <FlatList
          data={teams}
          keyExtractor={(t) => t.id}
          ListEmptyComponent={<Text style={styles.text}>No teams yet.</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => openTeam(item)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.name}`}
            >
              <Text style={styles.text}>{item.name}</Text>
              <Text style={styles.textSmall}>{item.role}</Text>
            </Pressable>
          )}
        />
      </View>
    );
  }

  // Screen 1: login
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Rota</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor="#888888"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor="#888888"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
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
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.buttonText}>Log in</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 72, backgroundColor: "#ffffff" },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 16, color: "#111111" },
  text: { fontSize: 16, color: "#111111" },
  textSmall: { fontSize: 14, color: "#555555", marginTop: 4 },
  link: { fontSize: 16, color: "#1a56db", marginBottom: 12 },
  card: {
    borderWidth: 1,
    borderColor: "#dddddd",
    borderRadius: 8,
    padding: 14,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: "#cccccc",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
    color: "#111111",
  },
  error: { color: "#b00020", marginVertical: 8 },
  button: {
    backgroundColor: "#1a56db",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    minHeight: 48,
    justifyContent: "center",
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#ffffff", fontSize: 16, fontWeight: "600" },
});