import * as SecureStore from "expo-secure-store";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const TOKEN_KEY = "rota_token";
const REFRESH_KEY = "rota_refresh";

// Save the login key in the phone's secure box
export async function saveToken(token: string) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
}

// Read the login key back
export async function getToken() {
    return SecureStore.getItemAsync(TOKEN_KEY);
}

// Save and read the refresh key
export async function saveRefreshToken(token: string) {
    await SecureStore.setItemAsync(REFRESH_KEY, token);
}

export async function getRefreshToken() {
    return SecureStore.getItemAsync(REFRESH_KEY);
}

// Remove both keys (log out)
export async function clearToken() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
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
    await saveRefreshToken(data.refreshToken);
    return data.user as { id: string; name: string; email: string };
}

// Swap the refresh key for a new pair. Returns false if we must log in again.
async function doRefresh(): Promise<boolean> {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) return false;

    // A network error throws here and keeps the keys, so going offline never logs you out
    const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
    });

    if (res.status === 401) {
        await clearToken();
        return false;
    }
    if (!res.ok) {
        throw new Error("Could not refresh. Try again.");
    }

    const data = await res.json();
    await saveToken(data.token);
    await saveRefreshToken(data.refreshToken);
    return true;
}

// If two requests fail at once, they share ONE refresh.
// A second refresh with the same key would fail and log the user out.
let refreshing: Promise<boolean> | null = null;

function refreshSession() {
    if (!refreshing) {
        refreshing = doRefresh().finally(() => {
            refreshing = null;
        });
    }
    return refreshing;
}

async function send(method: string, path: string, body?: unknown) {
    const token = await getToken();
    return fetch(`${API_URL}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${token}`,
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
}

// Ask the server something, with any method. If the key expired, refresh once
// and try again. A 401 means the server did NOT process the request, so the
// second try cannot do the action twice.
async function authedRequest(method: string, path: string, body?: unknown) {
    let res = await send(method, path, body);

    if (res.status === 401) {
        const refreshed = await refreshSession();
        if (!refreshed) {
            throw new Error("Please log in again");
        }
        res = await send(method, path, body);
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error ?? "Request failed");
    }
    return data;
}

// Reading is the same as before
async function authedGet(path: string) {
    return authedRequest("GET", path);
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

export type FeedItem = {
    id: string;
    type: string;
    summary: string;
    createdAt: string;
};

// One page of the activity feed. The cursor says where the last page ended.
export async function getFeed(teamId: string, cursor?: string) {
    const query = cursor
        ? `?limit=20&cursor=${encodeURIComponent(cursor)}`
        : "?limit=20";
    const data = await authedGet(`/teams/${teamId}/feed${query}`);
    return data as { items: FeedItem[]; nextCursor: string | null };
}

export type MySwap = { id: string; shiftId: string; createdAt: string };

export type PendingSwap = {
    id: string;
    shiftId: string;
    requestedBy: string;
    status: string;
    createdAt: string;
    // New: added by the server so the manager can read the request
    requesterName: string;
    shiftStartsAt: string | null;
    shiftEndsAt: string | null;
};

// The shifts where I already have an open swap request
export async function getMySwaps(teamId: string) {
    const data = await authedGet(`/teams/${teamId}/swap-requests/mine`);
    return data.swaps as MySwap[];
}

// Ask to swap one of my shifts
export async function requestSwap(teamId: string, shiftId: string) {
    const data = await authedRequest(
        "POST",
        `/teams/${teamId}/shifts/${shiftId}/swap-requests`
    );
    return data.swap as { id: string };
}

// Managers and owners: the open requests of the whole team
export async function getPendingSwaps(teamId: string) {
    const data = await authedGet(`/teams/${teamId}/swap-requests`);
    return data.swaps as PendingSwap[];
}

// Managers and owners: approve or reject a request
export async function decideSwap(
    teamId: string,
    swapId: string,
    decision: "APPROVED" | "REJECTED",
    assignTo?: string
) {
    return authedRequest("PATCH", `/teams/${teamId}/swap-requests/${swapId}`, {
        decision,
        ...(assignTo ? { assignTo } : {}),
    });
}