import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { decideSwap, getPendingSwaps, type PendingSwap } from "../lib/api";
import { colors, radius, spacing, typography } from "../theme";

type Decision = "APPROVED" | "REJECTED";

export function SwapRequests({ teamId }: { teamId: string }) {
    const queryClient = useQueryClient();
    const [message, setMessage] = useState("");
    const key = ["pendingSwaps", teamId];

    // SERVER STATE: the open requests of the whole team
    const query = useQuery({
        queryKey: key,
        queryFn: () => getPendingSwaps(teamId),
    });

    // OPTIMISTIC UPDATE with ROLLBACK
    const decide = useMutation({
        mutationFn: (vars: { swapId: string; decision: Decision }) =>
            decideSwap(teamId, vars.swapId, vars.decision),

        // 1. Before the server answers: take the request out of the list at once
        onMutate: async (vars) => {
            setMessage("");
            await queryClient.cancelQueries({ queryKey: key });
            const previous = queryClient.getQueryData<PendingSwap[]>(key);
            queryClient.setQueryData<PendingSwap[]>(key, (old) =>
                (old ?? []).filter((s) => s.id !== vars.swapId)
            );
            return { previous };
        },

        // 2. The server refused: put the request back and say why
        onError: (error, _vars, context) => {
            queryClient.setQueryData(key, context?.previous);
            setMessage(error instanceof Error ? error.message : "Could not save the decision");
        },

        // 3. Either way, ask the server for the real lists
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: key });
            queryClient.invalidateQueries({ queryKey: ["shifts", teamId] });
            queryClient.invalidateQueries({ queryKey: ["mySwaps", teamId] });
        },
    });

    if (query.isPending) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    if (query.isError) {
        return (
            <View style={styles.center}>
                <Text style={styles.error}>Could not load the requests.</Text>
                <Pressable
                    style={styles.retry}
                    onPress={() => query.refetch()}
                    accessibilityRole="button"
                    accessibilityLabel="Try again"
                >
                    <Text style={styles.retryText}>Try again</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.list}>
            {message ? <Text style={styles.error}>{message}</Text> : null}
            <FlatList
                data={query.data}
                keyExtractor={(s) => s.id}
                refreshing={query.isRefetching}
                onRefresh={() => query.refetch()}
                ListEmptyComponent={<Text style={styles.body}>No open requests.</Text>}
                renderItem={({ item }) => (
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>{item.requesterName}</Text>
                        <Text style={styles.cardSub}>
                            {item.shiftStartsAt
                                ? `wants to swap ${new Date(item.shiftStartsAt).toLocaleString()}`
                                : "wants to swap a shift"}
                        </Text>
                        <View style={styles.row}>
                            <Pressable
                                style={[styles.button, styles.approve]}
                                onPress={() => decide.mutate({ swapId: item.id, decision: "APPROVED" })}
                                accessibilityRole="button"
                                accessibilityLabel={`Approve the swap request from ${item.requesterName}`}
                            >
                                <Text style={styles.buttonText}>Approve</Text>
                            </Pressable>
                            <Pressable
                                style={[styles.button, styles.reject]}
                                onPress={() => decide.mutate({ swapId: item.id, decision: "REJECTED" })}
                                accessibilityRole="button"
                                accessibilityLabel={`Reject the swap request from ${item.requesterName}`}
                            >
                                <Text style={styles.rejectText}>Reject</Text>
                            </Pressable>
                        </View>
                    </View>
                )}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    list: { flex: 1 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
    body: { ...typography.bodyLarge, color: colors.onSurface },
    error: { ...typography.bodyMedium, color: colors.error, marginVertical: spacing.sm, textAlign: "center" },
    card: {
        backgroundColor: colors.surfaceVariant,
        borderRadius: radius.md,
        padding: spacing.md,
        marginTop: spacing.md,
    },
    cardTitle: { ...typography.titleLarge, color: colors.onSurface },
    cardSub: { ...typography.bodyMedium, color: colors.onSurfaceVariant, marginTop: spacing.xs },
    row: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
    button: {
        flex: 1,
        minHeight: 48,
        borderRadius: radius.md,
        alignItems: "center",
        justifyContent: "center",
    },
    approve: { backgroundColor: colors.primary },
    reject: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
    buttonText: { ...typography.button, color: colors.onPrimary },
    rejectText: { ...typography.button, color: colors.primary },
    retry: {
        backgroundColor: colors.primary,
        borderRadius: radius.md,
        padding: spacing.md,
        marginTop: spacing.md,
        minHeight: 48,
        justifyContent: "center",
    },
    retryText: { ...typography.button, color: colors.onPrimary },
});