import { create } from "zustand";

type Team = { id: string; name: string; role: string };

// CLIENT STATE: things that live only in the app and never on the server.
// The server data (teams, shifts, the feed) is handled by TanStack Query instead.
type SessionState = {
    userName: string;
    selectedTeam: Team | null;
    setUserName: (name: string) => void;
    selectTeam: (team: Team | null) => void;
    clear: () => void;
};

export const useSession = create<SessionState>((set) => ({
    userName: "",
    selectedTeam: null,
    setUserName: (userName) => set({ userName }),
    selectTeam: (selectedTeam) => set({ selectedTeam }),
    clear: () => set({ userName: "", selectedTeam: null }),
}));