import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  Shield,
} from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppSession } from "@/context/app-session-context";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { OPERATIONS_MODULES } from "@/lib/operations-modules";
import { Radii, Spacing } from "@/theme/tokens";

interface StaffMemberDTO {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MANAGEMENT" | string;
  image: string | null;
  permissions: string[];
  hasPin: boolean;
  pinResetRequested: boolean;
}

function AssignmentsBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { role } = useAppSession();

  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<StaffMemberDTO | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const query = useQuery({
    queryKey: ["ops", "staff", "assignments"],
    queryFn: () => apiFetch<{ staff: StaffMemberDTO[] }>("/api/v1/management/staff"),
    enabled: role === "ADMIN",
  });

  const togglePermMutation = useMutation({
    mutationFn: async ({
      userId,
      permissions,
    }: {
      userId: string;
      permissions: string[];
    }) => {
      setSavingUserId(userId);
      return apiFetch(`/api/v1/admin/users/${userId}/permissions`, {
        method: "PATCH",
        body: { permissions },
      });
    },
    onSuccess: (_data, vars) => {
      Haptics.selectionAsync().catch(() => {});
      queryClient.setQueryData<{ staff: StaffMemberDTO[] }>(
        ["ops", "staff", "assignments"],
        (prev) => {
          if (!prev) return prev;
          return {
            staff: prev.staff.map((m) =>
              m.id === vars.userId ? { ...m, permissions: vars.permissions } : m
            ),
          };
        }
      );
    },
    onError: (err) => {
      Alert.alert(
        "Update Failed",
        err instanceof ApiError ? err.message : "Could not update module permissions."
      );
    },
    onSettled: () => {
      setSavingUserId(null);
    },
  });

  const resetPinMutation = useMutation({
    mutationFn: (managerId: string) =>
      apiFetch<{ success?: boolean; message?: string }>("/api/v1/operations/pin/admin-reset", {
        method: "POST",
        body: { managerId },
      }),
    onSuccess: (data, managerId) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({
        type: "success",
        message: data.message || "Operations PIN reset successfully.",
      });
      queryClient.setQueryData<{ staff: StaffMemberDTO[] }>(
        ["ops", "staff", "assignments"],
        (prev) => {
          if (!prev) return prev;
          return {
            staff: prev.staff.map((m) =>
              m.id === managerId ? { ...m, hasPin: false, pinResetRequested: false } : m
            ),
          };
        }
      );
      setConfirmTarget(null);
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        message: err instanceof ApiError ? err.message : "Failed to reset PIN.",
      });
    },
  });

  if (role !== "ADMIN") {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <EmptyState
          title="Administrator Only"
          description="Task assignments and staff PIN resets are restricted to Admins."
        />
      </View>
    );
  }

  const managers = (query.data?.staff ?? []).filter(
    (m) => m.role === "MANAGEMENT" || m.role === "ADMIN"
  );

  const handleToggle = (manager: StaffMemberDTO, moduleId: string) => {
    if (manager.role === "ADMIN" || savingUserId === manager.id) return;
    const current = manager.permissions ?? [];
    const next = current.includes(moduleId)
      ? current.filter((p) => p !== moduleId)
      : [...current, moduleId];
    togglePermMutation.mutate({ userId: manager.id, permissions: next });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => {
            void query.refetch();
          }}
          tintColor={colors.primary}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      <View>
        <Text style={[styles.heading, { color: colors.foreground }]}>Task Assignments</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Delegate specific operational modules to Management staff and manage Operations PINs.
        </Text>
      </View>

      {feedback ? (
        <View
          style={[
            styles.feedbackBanner,
            {
              backgroundColor:
                feedback.type === "success" ? colors.successSoft : colors.destructiveSoft,
            },
          ]}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 size={16} color={colors.success} />
          ) : (
            <AlertTriangle size={16} color={colors.destructive} />
          )}
          <Text
            style={[
              styles.feedbackText,
              {
                color: feedback.type === "success" ? colors.success : colors.destructive,
              },
            ]}
          >
            {feedback.message}
          </Text>
          <Pressable onPress={() => setFeedback(null)}>
            <Text style={[styles.dismissText, { color: colors.mutedForeground }]}>Dismiss</Text>
          </Pressable>
        </View>
      ) : null}

      {query.isLoading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={220} borderRadius={Radii.xl} />
          <Skeleton height={220} borderRadius={Radii.xl} />
        </View>
      ) : managers.length === 0 ? (
        <EmptyState
          title="No Management Staff Found"
          description='Assign the "MANAGEMENT" role to a user via User Management first.'
        />
      ) : (
        managers.map((manager) => {
          const isAdmin = manager.role === "ADMIN";
          return (
            <Card key={manager.id} style={styles.staffCard}>
              {/* Staff Header */}
              <View style={styles.staffHeader}>
                <Avatar uri={manager.image} name={manager.name} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.staffName, { color: colors.foreground }]} numberOfLines={1}>
                    {manager.name}
                  </Text>
                  <Text
                    style={[styles.staffEmail, { color: colors.mutedForeground }]}
                    numberOfLines={1}
                  >
                    {manager.email}
                  </Text>
                  <View style={styles.roleRow}>
                    <Shield size={12} color={colors.primary} />
                    <Text style={[styles.roleText, { color: colors.primary }]}>
                      {manager.role}
                    </Text>
                  </View>
                </View>
              </View>

              {isAdmin ? (
                <Text style={styles.adminNote}>
                  Admins inherently have access to all operational modules.
                </Text>
              ) : null}

              {/* Operations PIN Status & Reset */}
              <View style={[styles.pinBox, { borderColor: colors.border }]}>
                <View style={styles.pinRow}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <KeyRound size={13} color={colors.mutedForeground} />
                    <Text style={[styles.pinLabel, { color: colors.mutedForeground }]}>
                      Operations PIN:
                    </Text>
                  </View>

                  {manager.pinResetRequested ? (
                    <View style={[styles.pinPill, { backgroundColor: colors.warningSoft }]}>
                      <AlertTriangle size={11} color={colors.warning} />
                      <Text style={[styles.pinPillText, { color: colors.warning }]}>
                        Reset Requested
                      </Text>
                    </View>
                  ) : manager.hasPin ? (
                    <View style={[styles.pinPill, { backgroundColor: colors.successSoft }]}>
                      <CheckCircle2 size={11} color={colors.success} />
                      <Text style={[styles.pinPillText, { color: colors.success }]}>
                        Configured
                      </Text>
                    </View>
                  ) : (
                    <View style={[styles.pinPill, { backgroundColor: colors.muted }]}>
                      <Text style={[styles.pinPillText, { color: colors.mutedForeground }]}>
                        No PIN Set
                      </Text>
                    </View>
                  )}
                </View>

                {!isAdmin ? (
                  <Button
                    title={
                      resetPinMutation.isPending && confirmTarget?.id === manager.id
                        ? "Resetting..."
                        : "Reset Operations PIN"
                    }
                    variant="outline"
                    size="sm"
                    fullWidth
                    onPress={() => setConfirmTarget(manager)}
                    leftIcon={<RotateCcw size={13} color={colors.foreground} />}
                  />
                ) : null}
              </View>

              {/* Module Access 2-column Grid */}
              <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                Module Access
              </Text>
              <View style={styles.modulesGrid}>
                {OPERATIONS_MODULES.map((mod) => {
                  const hasAccess = isAdmin || (manager.permissions ?? []).includes(mod.id);
                  const disabled = isAdmin || savingUserId === manager.id;

                  return (
                    <Pressable
                      key={mod.id}
                      disabled={disabled}
                      onPress={() => handleToggle(manager, mod.id)}
                      style={[
                        styles.moduleChip,
                        {
                          backgroundColor: hasAccess ? colors.primarySoft : colors.background,
                          borderColor: hasAccess ? colors.primary : colors.border,
                          opacity: disabled ? 0.55 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.moduleChipLabel,
                          { color: hasAccess ? colors.primary : colors.mutedForeground },
                        ]}
                        numberOfLines={2}
                      >
                        {mod.shortLabel}
                      </Text>
                      <View
                        style={[
                          styles.checkSquare,
                          { backgroundColor: hasAccess ? colors.primary : colors.muted },
                        ]}
                      >
                        {hasAccess ? <Check size={11} color="#FFFFFF" strokeWidth={3} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          );
        })
      )}

      {/* Confirmation Modal */}
      <Modal
        visible={Boolean(confirmTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <View style={[styles.modalIcon, { backgroundColor: colors.warningSoft }]}>
              <RotateCcw size={22} color={colors.warning} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Reset Operations PIN
            </Text>
            <Text style={[styles.modalBody, { color: colors.mutedForeground }]}>
              Are you sure you want to reset the Operations PIN for{" "}
              <Text style={{ fontWeight: "700", color: colors.foreground }}>
                {confirmTarget?.name}
              </Text>{" "}
              ({confirmTarget?.email})?
            </Text>
            <View
              style={[
                styles.modalBullets,
                { backgroundColor: colors.muted, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.bullet, { color: colors.mutedForeground }]}>
                • Their current PIN will be removed immediately.
              </Text>
              <Text style={[styles.bullet, { color: colors.mutedForeground }]}>
                • They will be notified via email and in-app alert.
              </Text>
              <Text style={[styles.bullet, { color: colors.mutedForeground }]}>
                • On their next Operations visit, they will set a new 4-digit PIN.
              </Text>
            </View>
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                disabled={resetPinMutation.isPending}
                onPress={() => setConfirmTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Confirm Reset"
                variant="primary"
                size="sm"
                loading={resetPinMutation.isPending}
                onPress={() => {
                  if (confirmTarget) resetPinMutation.mutate(confirmTarget.id);
                }}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function OpsAssignmentsScreen() {
  return (
    <OperationsPinGuard>
      <AssignmentsBody />
    </OperationsPinGuard>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    paddingBottom: 96,
    gap: 12,
  },
  heading: {
    fontSize: 18,
    fontWeight: "800",
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  feedbackBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
  },
  dismissText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  staffCard: {
    padding: 14,
    gap: 10,
  },
  staffHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  staffName: {
    fontSize: 15,
    fontWeight: "800",
  },
  staffEmail: {
    fontSize: 12,
  },
  roleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },
  roleText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  adminNote: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#EA580C",
  },
  pinBox: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  pinRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pinLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  pinPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  pinPillText: {
    fontSize: 10.5,
    fontWeight: "700",
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: "800",
    marginTop: 2,
  },
  modulesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
  },
  moduleChip: {
    width: "48.8%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  moduleChipLabel: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: "600",
    lineHeight: 15,
  },
  checkSquare: {
    width: 18,
    height: 18,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: Spacing.lg,
  },
  modalCard: {
    padding: 20,
    gap: 12,
  },
  modalIcon: {
    width: 46,
    height: 46,
    borderRadius: Radii.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  modalBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  modalBullets: {
    padding: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    gap: 4,
  },
  bullet: {
    fontSize: 12,
    lineHeight: 17,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
});
