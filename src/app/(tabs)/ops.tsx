import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import {
  CheckSquare,
  ExternalLink,
  Lock,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react-native";
import React from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Badge, Button, Card, EmptyState, Skeleton, type BadgeVariant } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useOperationsPin } from "@/context/operations-pin-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { APP_CONFIG } from "@/lib/config";
import { formatShortDate } from "@/lib/media-url";
import { Radii, Spacing } from "@/theme/tokens";

interface StaffTaskDTO {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";
  dueDate: string | null;
}

interface ChatSummaryResponse {
  totalUnreadCount: number;
}

function priorityVariant(priority: string): BadgeVariant {
  if (priority === "URGENT") return "destructive";
  if (priority === "HIGH") return "warning";
  if (priority === "MEDIUM") return "primary";
  return "outline";
}

function nextStatus(status: StaffTaskDTO["status"]): StaffTaskDTO["status"] {
  if (status === "ASSIGNED") return "IN_PROGRESS";
  if (status === "IN_PROGRESS") return "COMPLETED";
  return "ASSIGNED";
}

function OpsHubContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { role } = useAppSession();
  const { lock } = useOperationsPin();

  const tasksQuery = useQuery({
    queryKey: ["ops", "tasks"],
    queryFn: () => apiFetch<{ tasks: StaffTaskDTO[] }>("/api/v1/management/tasks"),
  });

  const chatSummaryQuery = useQuery({
    queryKey: ["ops", "chat", "summary"],
    queryFn: () => apiFetch<ChatSummaryResponse>("/api/v1/chat"),
    refetchInterval: 20_000,
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: StaffTaskDTO["status"] }) =>
      apiFetch(`/api/v1/management/tasks/${id}`, {
        method: "PATCH",
        body: { status },
      }),
    onSuccess: () => {
      Haptics.selectionAsync().catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["ops", "tasks"] });
    },
    onError: (err) => {
      Alert.alert("Update Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const tasks = tasksQuery.data?.tasks ?? [];
  const unreadChats = chatSummaryQuery.data?.totalUnreadCount ?? 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={tasksQuery.isRefetching}
          onRefresh={() => {
            void Promise.all([tasksQuery.refetch(), chatSummaryQuery.refetch()]);
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.heading, { color: colors.foreground }]}>Operations Hub</Text>
          <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
            {role} · PIN Verified Session
          </Text>
        </View>
        <Button
          title="Lock"
          variant="outline"
          size="sm"
          onPress={lock}
          leftIcon={<Lock size={14} color={colors.foreground} />}
        />
      </View>

      {/* Quick Action Cards */}
      <View style={styles.actionGrid}>
        <Pressable
          onPress={() => router.push("/ops/chat")}
          style={[
            styles.actionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.actionTop}>
            <MessageSquare size={20} color={colors.primary} />
            {unreadChats > 0 ? <Badge label={`${unreadChats} new`} variant="primary" /> : null}
          </View>
          <Text style={[styles.actionTitle, { color: colors.foreground }]}>Staff Chat</Text>
          <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
            HQ group & DMs
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/ops/moderation")}
          style={[
            styles.actionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <ShieldCheck size={20} color={colors.secondary} />
          <Text style={[styles.actionTitle, { color: colors.foreground }]}>
            Quick Moderation
          </Text>
          <Text style={[styles.actionSub, { color: colors.mutedForeground }]}>
            Art, Shop, KYC, Payouts
          </Text>
        </Pressable>
      </View>

      <Button
        title="Open Full Web Admin Dashboard"
        variant="outline"
        size="md"
        fullWidth
        onPress={() =>
          void WebBrowser.openBrowserAsync(`${APP_CONFIG.apiBaseUrl}/app/admin/dashboard`)
        }
        leftIcon={<ExternalLink size={15} color={colors.foreground} />}
      />

      {/* Tasks List */}
      <View style={{ gap: 10 }}>
        <View style={styles.sectionHeader}>
          <CheckSquare size={17} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Operational Tasks ({tasks.length})
          </Text>
        </View>

        {tasksQuery.isLoading ? (
          <View style={{ gap: 10 }}>
            <Skeleton height={96} borderRadius={Radii.lg} />
            <Skeleton height={96} borderRadius={Radii.lg} />
          </View>
        ) : tasks.length === 0 ? (
          <EmptyState
            title="No assigned tasks"
            description="Assigned operational tasks will appear here."
          />
        ) : (
          tasks.map((task) => {
            const next = nextStatus(task.status);
            return (
              <Card key={task.id} style={styles.taskCard}>
                <View style={styles.rowBetween}>
                  <Text
                    style={[styles.taskTitle, { color: colors.foreground }]}
                    numberOfLines={2}
                  >
                    {task.title}
                  </Text>
                  <Badge label={task.priority} variant={priorityVariant(task.priority)} />
                </View>

                {task.description ? (
                  <Text
                    numberOfLines={2}
                    style={[styles.taskDesc, { color: colors.mutedForeground }]}
                  >
                    {task.description}
                  </Text>
                ) : null}

                <View style={styles.taskFooter}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Badge
                      label={task.status.replace("_", " ")}
                      variant={
                        task.status === "COMPLETED"
                          ? "success"
                          : task.status === "IN_PROGRESS"
                            ? "secondary"
                            : "outline"
                      }
                    />
                    {task.dueDate ? (
                      <Text style={[styles.dueText, { color: colors.mutedForeground }]}>
                        Due {formatShortDate(task.dueDate).day} {formatShortDate(task.dueDate).month}
                      </Text>
                    ) : null}
                  </View>

                  <Button
                    title={
                      next === "IN_PROGRESS"
                        ? "Start"
                        : next === "COMPLETED"
                          ? "Complete"
                          : "Reopen"
                    }
                    variant={next === "COMPLETED" ? "secondary" : "primary"}
                    size="sm"
                    loading={updateTaskMutation.isPending}
                    onPress={() => updateTaskMutation.mutate({ id: task.id, status: next })}
                  />
                </View>
              </Card>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

export default function OpsTabScreen() {
  const { colors } = useAppTheme();
  const { role } = useAppSession();

  if (role !== "ADMIN" && role !== "MANAGEMENT") {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          icon={<ShieldAlert size={24} color={colors.destructive} />}
          title="Operations Access Required"
          description="This hub is restricted to authorized Skrach Art Management and Admin staff."
        />
      </View>
    );
  }

  return (
    <OperationsPinGuard>
      <OpsHubContent />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.bottomNavClearance,
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: {
    fontSize: 21,
    fontWeight: "800",
  },
  subheading: {
    fontSize: 12.5,
  },
  actionGrid: {
    flexDirection: "row",
    gap: 10,
  },
  actionCard: {
    flex: 1,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  actionTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actionTitle: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  actionSub: {
    fontSize: 11.5,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  taskCard: {
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  taskTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "700",
  },
  taskDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  taskFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  dueText: {
    fontSize: 11.5,
    fontWeight: "600",
  },
});
