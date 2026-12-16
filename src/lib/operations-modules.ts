import {
  Activity,
  CalendarDays,
  DollarSign,
  FileWarning,
  Mail,
  PackageCheck,
  Palette,
  ShoppingCart,
  Sparkles,
  Users,
} from "lucide-react-native";
import type React from "react";

export type OperationsModuleId =
  | "TEMP_ARTISTS"
  | "ARTIST_APPLICATIONS"
  | "SHOP_PRODUCTS"
  | "CONTENT"
  | "WORKSHOPS"
  | "FINANCE"
  | "NEWSLETTERS"
  | "USERS"
  | "ORDERS"
  | "SUBSCRIPTIONS";

export interface OperationsModuleConfig {
  id: OperationsModuleId;
  title: string;
  shortLabel: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  gradient: [string, string];
  subtitleColor: string;
}

/**
 * Exact 10 operational modules mirroring webapp/src/app/app/tasks/tasks-client.tsx.
 */
export const OPERATIONS_MODULES: OperationsModuleConfig[] = [
  {
    id: "TEMP_ARTISTS",
    title: "Artist & Media Ingestion",
    shortLabel: "Artist & Media Ingestion",
    description: "Create temporary artist profiles, ingest media content, and manage accounts.",
    href: "/ops/temp-artists",
    icon: Sparkles,
    gradient: ["#7C3AED", "#9333EA"], // violet-600 -> purple-600
    subtitleColor: "#EDE9FE",
  },
  {
    id: "ARTIST_APPLICATIONS",
    title: "Artist Applications",
    shortLabel: "Artist Applications",
    description: "Review, verify, and approve creator onboarding applications.",
    href: "/ops/artist-applications",
    icon: Palette,
    gradient: ["#EC4899", "#F43F5E"], // pink-500 -> rose-500
    subtitleColor: "#FCE7F3",
  },
  {
    id: "SHOP_PRODUCTS",
    title: "Shop Product Reviews",
    shortLabel: "Shop Product Reviews",
    description: "Inspect Artist submissions, verify pricing & galleries, and publish to SkrachShop.",
    href: "/ops/products",
    icon: PackageCheck,
    gradient: ["#F59E0B", "#EA580C"], // amber-500 -> orange-600
    subtitleColor: "#FEF3C7",
  },
  {
    id: "CONTENT",
    title: "Content Moderation",
    shortLabel: "Content Moderation",
    description: "Audit and moderate community media uploads.",
    href: "/ops/content",
    icon: FileWarning,
    gradient: ["#F97316", "#EF4444"], // orange-500 -> red-500
    subtitleColor: "#FFEDD5",
  },
  {
    id: "WORKSHOPS",
    title: "Initiatives Management",
    shortLabel: "Initiatives Management",
    description: "Manage physical and virtual initiatives, projects, and events.",
    href: "/ops/workshops",
    icon: CalendarDays,
    gradient: ["#3B82F6", "#6366F1"], // blue-500 -> indigo-500
    subtitleColor: "#DBEAFE",
  },
  {
    id: "FINANCE",
    title: "Payouts & Finances",
    shortLabel: "Payouts & Finances",
    description: "Process creator withdrawals and view ledgers.",
    href: "/ops/payouts",
    icon: DollarSign,
    gradient: ["#10B981", "#14B8A6"], // emerald-500 -> teal-500
    subtitleColor: "#D1FAE5",
  },
  {
    id: "NEWSLETTERS",
    title: "Emails & Newsletters",
    shortLabel: "Newsletters",
    description: "Schedule and dispatch community emails.",
    href: "/ops/emails",
    icon: Mail,
    gradient: ["#A855F7", "#EC4899"], // purple-500 -> pink-500
    subtitleColor: "#F3E8FF",
  },
  {
    id: "USERS",
    title: "User Management",
    shortLabel: "User Management",
    description: "Manage accounts, roles, and profiles.",
    href: "/ops/users",
    icon: Users,
    gradient: ["#06B6D4", "#3B82F6"], // cyan-500 -> blue-500
    subtitleColor: "#CFFAFE",
  },
  {
    id: "ORDERS",
    title: "Global Orders",
    shortLabel: "Global Orders",
    description: "Monitor commerce fulfillment and sales.",
    href: "/ops/orders",
    icon: ShoppingCart,
    gradient: ["#EAB308", "#F97316"], // yellow-500 -> orange-500
    subtitleColor: "#FEF9C3",
  },
  {
    id: "SUBSCRIPTIONS",
    title: "Subscriptions",
    shortLabel: "Subscriptions",
    description: "Manage ad-free premium accounts, tiers, and manual grants.",
    href: "/ops/subscriptions",
    icon: Activity,
    gradient: ["#F43F5E", "#EF4444"], // rose-500 -> red-500
    subtitleColor: "#FFE4E6",
  },
];
