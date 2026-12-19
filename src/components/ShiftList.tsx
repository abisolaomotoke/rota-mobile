import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { getMySwaps, getShifts, requestSwap, type MySwap } from "../lib/api";
import { colors, radius, spacing, typography } from "../theme";

export function ShiftList({ teamId, userId }: { teamId: string; userId: string }) {
    const queryClient = useQueryClient();
    const [message, setMessage] = useState("");

    // SERVER STATE: the shifts, and which of my shifts already have an open request
    const shiftsQuery = useQuery({
        queryKey: ["shifts", teamId],
        queryFn: () => getShifts(teamId),
    });
    const swapsQuery = useQuery({
        queryKey: ["mySwaps", teamId],
        queryFn: () => getMySwaps(teamId),
    });

    const swapKey = ["mySwaps", teamId];

    // OPTIMISTIC UPDATE with ROLLBACK
    const swapMutation = useMutation({
        mutationFn: (shiftId: string) => requestSwap(teamId, shiftId),

        // 1. Before the server answers: show "Swap requested" at once
        onMutate: async (shiftId: string) => {
            setMessage("");
            await queryClient.cancelQueries({ queryKey: swapKey });
            const previous = queryClient.getQueryData<MySwap[]>(swapKey);
            queryClient.setQueryData<MySwap[]>(swapKey, (old) => [
                ...(old ?? []),
                { id: `temp-${shiftId}`, shiftId, createdAt: new Date().toISOString() },
            ]);
            return { previous };
        },

        // 2. The server refused: put things back and say why
        onError: (error, _shiftId, context) => {
            queryClient.setQueryData(swapKey, context?.previous);
            setMessage(error instanceof Error ? error.message : "Could not request the swap");
        },

        // 3. Either way, ask the server for the real list
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: swapKey });
        },
    });

    if (shiftsQuery.isPending) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    if (shiftsQuery.isError) {
        return (
            <View style={styles.center}>
                <Text style={styles.error}>Could not load the shifts.</Text>
                <Pressable
                    style={styles.button}
                    onPress={() => shiftsQuery.refetch()}
                    accessibilityRole="button"
                    accessibilityLabel="Try again"
                >
                    <Text style={styles.buttonText}>Try again</Text>
                </Pressable>
            </View>
        );
    }

    const openSwapShiftIds = new Set((swapsQuery.data ?? []).map((s) => s.shiftId));

    return (
        <View style={styles.list}>
            {message ? <Text style={styles.error}>{message}</Text> : null}
            <FlatList
                data={shiftsQuery.data}
                keyExtractor={(s) => s.id}
                refreshing={shiftsQuery.isRefetching}
                onRefresh={() => {
                    shiftsQuery.refetch();
                    swapsQuery.refetch();
                }}
                ListEmptyComponent={<Text style={styles.body}>No shifts yet.</Text>}
                renderItem={({ item }) => {
                    const isMine = item.assignedTo === userId;
                    const requested = openSwapShiftIds.has(item.id);
                    return (
                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>{new Date(item.startsAt).toLocaleString()}</Text>
                            <Text style={styles.cardSub}>until {new Date(item.endsAt).toLocaleString()}</Text>
                            {isMine ? (
                                requested ? (
                                    <Text style={styles.requested}>Swap requested</Text>
                                ) : (
                                    <Pressable
                                        style={styles.swapButton}
                                        onPress={() => swapMutation.mutate(item.id)}
                                        accessibilityRole="button"
                                        accessibilityLabel="Request a swap for this shift"
                                    >
                                        <Text style={styles.swapButtonText}>Request swap</Text>
                                    </Pressable>
                                )
                            ) : null}
                        </View>
                    );
                }}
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
    requested: { ...typography.labelLarge, color: colors.secondary, marginTop: spacing.sm },
    swapButton: {
        backgroundColor: colors.primary,
        borderRadius: radius.md,
        marginTop: spacing.sm,
        minHeight: 48,
        justifyContent: "center",
        alignItems: "center",
    },
    swapButtonText: { ...typography.button, color: colors.onPrimary },
    button: {
        backgroundColor: colors.primary,
        borderRadius: radius.md,
        padding: spacing.md,
        marginTop: spacing.md,
        minHeight: 48,
        justifyContent: "center",
    },
    buttonText: { ...typography.button, color: colors.onPrimary },
});