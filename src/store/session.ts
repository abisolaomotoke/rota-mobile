import { create } from "zustand";

type Team = { id: string; name: string; role: string };

// CLIENT STATE: things that live only in the app and never on the server.
// The server data (teams, shifts, the feed, swaps) is handled by TanStack Query instead.
type SessionState = {
    userId: string;
    userName: string;
    selectedTeam: Team | null;
    setUser: (id: string, name: string) => void;
    selectTeam: (team: Team | null) => void;
    clear: () => void;
};

export const useSession = create<SessionState>((set) => ({
    userId: "",
    userName: "",
    selectedTeam: null,
    setUser: (userId, userName) => set({ userId, userName }),
    selectTeam: (selectedTeam) => set({ selectedTeam }),
    clear: () => set({ userId: "", userName: "", selectedTeam: null }),
}));