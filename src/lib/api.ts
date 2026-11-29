import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const TOKEN_KEY = "rota_token";

// Save the login key in the phone's secure box
export async function saveToken(token: string) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
}

// Read the login key back
export async function getToken() {
    return SecureStore.getItemAsync(TOKEN_KEY);
}

// Remove the login key (log out)
export async function clearToken() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
}

// Log in: send email and password to the server
export async function login(email: string, password: string) {
    const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error ?? "Login failed");
    }
    await saveToken(data.token);
    return data.user as { id: string; name: string; email: string };
}

// Ask the server a question, showing our login key
async function authedGet(path: string) {
    const token = await getToken();
    const res = await fetch(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error ?? "Request failed");
    }
    return data;
}

// The teams I belong to
export async function getTeams() {
    const data = await authedGet("/teams");
    return data.teams as { id: string; name: string; role: string }[];
}

// The shifts of one team
export async function getShifts(teamId: string) {
    const data = await authedGet(`/teams/${teamId}/shifts`);
    return data.shifts as {
        id: string;
        startsAt: string;
        endsAt: string;
        assignedTo: string | null;
    }[];

}