import { FlashList } from "@shopify/flash-list";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { getFeed, type FeedItem } from "../lib/api";
import { colors, radius, spacing, typography } from "../theme";

export function FeedList({ teamId }: { teamId: string }) {
    // INFINITE QUERY: loads one page at a time. The cursor from each page
    // is used to ask for the next page.
    const query = useInfiniteQuery({
        queryKey: ["feed", teamId],
        queryFn: ({ pageParam }) => getFeed(teamId, pageParam),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    });

    const items: FeedItem[] = query.data?.pages.flatMap((page) => page.items) ?? [];

    // LOADING state: the very first load
    if (query.isPending) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    // ERROR state: the first load failed
    if (query.isError && items.length === 0) {
        return (
            <View style={styles.center}>
                <Text style={styles.error}>Could not load the feed.</Text>
                <Pressable
                    style={styles.button}
                    onPress={() => query.refetch()}
                    accessibilityRole="button"
                    accessibilityLabel="Try again"
                >
                    <Text style={styles.buttonText}>Try again</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <FlashList
            data={items}
            keyExtractor={(item) => item.id}
            // PULL TO REFRESH
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            onRefresh={() => query.refetch()}
            // INFINITE SCROLL. The guard stops duplicate requests when you scroll fast.
            onEndReached={() => {
                if (query.hasNextPage && !query.isFetchingNextPage) {
                    query.fetchNextPage();
                }
            }}
            onEndReachedThreshold={0.5}
            // EMPTY state
            ListEmptyComponent={<Text style={styles.body}>No activity yet.</Text>}
            renderItem={({ item }) => (
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>{item.summary}</Text>
                    <Text style={styles.cardSub}>
                        {item.type} · {new Date(item.createdAt).toLocaleString()}
                    </Text>
                </View>
            )}
            ListFooterComponent={
                query.isFetchingNextPage ? (
                    // LOADING MORE state
                    <ActivityIndicator style={styles.footer} color={colors.primary} />
                ) : query.isFetchNextPageError ? (
                    // ERROR state while loading more
                    <Pressable
                        onPress={() => query.fetchNextPage()}
                        style={styles.footer}
                        accessibilityRole="button"
                        accessibilityLabel="Try loading more"
                    >
                        <Text style={styles.error}>Could not load more. Tap to try again.</Text>
                    </Pressable>
                ) : !query.hasNextPage && items.length > 0 ? (
                    // END-OF-LIST state
                    <Text style={[styles.cardSub, styles.footer]}>You have reached the end.</Text>
                ) : null
            }
        />
    );
}

const styles = StyleSheet.create({
    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
    body: { ...typography.bodyLarge, color: colors.onSurface },
    error: { ...typography.bodyMedium, color: colors.error, textAlign: "center" },
    card: {
        backgroundColor: colors.surfaceVariant,
        borderRadius: radius.md,
        padding: spacing.md,
        marginTop: spacing.md,
    },
    cardTitle: { ...typography.titleLarge, color: colors.onSurface },
    cardSub: { ...typography.bodyMedium, color: colors.onSurfaceVariant, marginTop: spacing.xs },
    footer: { marginVertical: spacing.md, textAlign: "center" },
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