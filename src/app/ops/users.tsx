import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Search, Shield, Users } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { OperationsPinGuard } from "@/components/operations/OperationsPinGuard";
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { useAppTheme } from "@/context/theme-context";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Radii, Spacing } from "@/theme/tokens";

const ASSIGNABLE_ROLES = ["USER", "STUDENT", "ARTIST", "MANAGEMENT"] as const;
const FILTER_ROLES = ["ALL", "USER", "STUDENT", "ARTIST", "MANAGEMENT", "ADMIN"] as const;

interface AdminUserDTO {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  image: string | null;
  createdAt: string;
}

function UsersBody() {
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();

  const [roleFilter, setRoleFilter] = useState<(typeof FILTER_ROLES)[number]>("ALL");
  const [search, setSearch] = useState("");
  const [roleTarget, setRoleTarget] = useState<AdminUserDTO | null>(null);

  const query = useQuery({
    queryKey: ["ops", "users", roleFilter],
    queryFn: () =>
      apiFetch<{ users: AdminUserDTO[] }>(
        roleFilter === "ALL"
          ? "/api/v1/admin/users"
          : `/api/v1/admin/users?role=${roleFilter}`
      ),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      apiFetch(`/api/v1/admin/users/${id}/role`, {
        method: "PATCH",
        body: { role },
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setRoleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["ops", "users"] });
    },
    onError: (err) => {
      Alert.alert("Role Update Failed", err instanceof ApiError ? err.message : "Try again.");
    },
  });

  const users = query.data?.users ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, search]);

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
        <Text style={[styles.heading, { color: colors.foreground }]}>User Management</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          Browse accounts, filter by role, and update user privileges.
        </Text>
      </View>

      <View
        style={[
          styles.searchWrap,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Search size={15} color={colors.mutedForeground} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name or email..."
          placeholderTextColor={colors.mutedForeground}
          style={[styles.searchInput, { color: colors.foreground }]}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {FILTER_ROLES.map((r) => {
          const active = roleFilter === r;
          return (
            <Pressable
              key={r}
              onPress={() => setRoleFilter(r)}
              style={[
                styles.pill,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                {r}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.isLoading ? (
        <View style={{ gap: 10 }}>
          <Skeleton height={80} borderRadius={Radii.xl} />
          <Skeleton height={80} borderRadius={Radii.xl} />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users size={24} color={colors.primary} />}
          title="No users found"
          description="Adjust your search or role filter."
        />
      ) : (
        filtered.map((u) => (
          <Card key={u.id} style={styles.card}>
            <View style={styles.row}>
              <Avatar uri={u.image} name={u.name} size={42} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
                  {u.name}
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {u.email}
                </Text>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 3 }}>
                  <Badge
                    label={u.role}
                    variant={
                      u.role === "ADMIN"
                        ? "primary"
                        : u.role === "MANAGEMENT"
                          ? "secondary"
                          : "outline"
                    }
                  />
                  {u.status !== "ACTIVE" ? (
                    <Badge label={u.status} variant="destructive" />
                  ) : null}
                </View>
              </View>
              {u.role !== "ADMIN" ? (
                <Button
                  title="Role"
                  variant="outline"
                  size="sm"
                  onPress={() => setRoleTarget(u)}
                  leftIcon={<Shield size={13} color={colors.foreground} />}
                />
              ) : null}
            </View>
          </Card>
        ))
      )}

      <Modal
        visible={Boolean(roleTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRoleTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              Change Role for {roleTarget?.name}
            </Text>
            <View style={{ gap: 8 }}>
              {ASSIGNABLE_ROLES.map((r) => {
                const current = roleTarget?.role === r;
                return (
                  <Button
                    key={r}
                    title={current ? `${r} (Current)` : `Assign ${r}`}
                    variant={current ? "primary" : "outline"}
                    size="md"
                    fullWidth
                    disabled={current || updateRoleMutation.isPending}
                    onPress={() => {
                      if (roleTarget) updateRoleMutation.mutate({ id: roleTarget.id, role: r });
                    }}
                  />
                );
              })}
            </View>
            <Button
              title="Cancel"
              variant="ghost"
              size="sm"
              fullWidth
              onPress={() => setRoleTarget(null)}
            />
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

export default function OpsUsersScreen() {
  return (
    <OperationsPinGuard>
      <UsersBody />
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
  },
  tabs: {
    gap: 8,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    padding: 13,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  name: {
    fontSize: 14.5,
    fontWeight: "800",
  },
  meta: {
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: Spacing.lg,
  },
  modalCard: {
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
});
