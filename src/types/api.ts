export type UserRole = "USER" | "STUDENT" | "ARTIST" | "MANAGEMENT" | "ADMIN";
export type UserStatus = "ACTIVE" | "SUSPENDED" | "DELETED";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  status: UserStatus | string;
  permissions: string[];
}

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  profile: {
    bio: string | null;
    avatarUrl: string | null;
    coverPhoto: string | null;
    surname: string | null;
    phone: string | null;
    address: string | null;
    nickname: string | null;
    interests: string[];
    hobbies: string | null;
  } | null;
}

export interface EventDTO {
  id: string;
  title: string;
  description?: string | null;
  date: string;
  location: string;
  time: string;
  imageUrl: string;
  price?: number | null;
  capacity?: number | null;
  organizer?: string | null;
  tags?: string | null;
}

export interface ProgramDTO {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  label?: string | null;
  startDate?: string | null;
  duration?: string | null;
  price?: number | null;
  capacity?: number | null;
  benefits?: string | null;
}

export interface WorkshopDTO {
  id: string;
  title: string;
  description: string;
  date?: string;
  time?: string;
  location?: string;
  imageUrl: string;
  price?: number | null;
  capacity?: number | null;
  instructorName?: string | null;
  instructorBio?: string | null;
  prerequisites?: string | null;
  skillsGained?: string | null;
}

export interface ArtistSummaryDTO {
  id: string;
  name: string | null;
  image?: string | null;
  profile?: {
    nickname?: string | null;
    avatarUrl?: string | null;
    bio?: string | null;
  } | null;
}

export interface MediaItemDTO {
  id: string;
  title?: string | null;
  mediaUrl: string;
  type: "IMAGE" | "VIDEO" | string;
  description?: string | null;
  audioTrack?: string | null;
  status?: string;
  likes?: number;
  comments?: number;
  shares?: number;
  saved?: number;
  createdAt?: string;
  engagedAt?: string;
  author: ArtistSummaryDTO;
}

export interface PublicProductDTO {
  id: string;
  title: string;
  slug: string;
  shortDescription: string | null;
  description: string;
  category: string | null;
  tags: string[];
  currency: string;
  basePriceCents: number;
  minPriceCents: number;
  maxPriceCents: number;
  totalAvailableQuantity: number;
  inStock: boolean;
  sellerDisplayName: string;
  primaryImageUrl: string | null;
  media: Array<{
    id: string;
    type: "IMAGE" | "VIDEO";
    url: string;
    thumbnailUrl: string | null;
    sortOrder: number;
    isPrimary: boolean;
  }>;
  options: Array<{
    id: string;
    name: string;
    values: string[];
    sortOrder: number;
  }>;
  variants: Array<{
    id: string;
    sku: string | null;
    label: string;
    options: Record<string, string>;
    priceCents: number;
    availableQuantity: number;
    isDefault: boolean;
  }>;
}

export interface HomeFeedResponse {
  events: EventDTO[];
  programs: ProgramDTO[];
  workshops: WorkshopDTO[];
  artists: ArtistSummaryDTO[];
  reels: MediaItemDTO[];
  featuredProducts: PublicProductDTO[];
}

export interface NotificationItemDTO {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  relatedEntityId?: string | null;
  createdAt: string;
}

export interface NotificationSummaryDTO {
  unreadCount: number;
  notifications: NotificationItemDTO[];
}

export interface MobileConfigDTO {
  scheme: string;
  minVersion: string;
  latestVersion: string;
  maintenanceMode: boolean;
  providers: {
    emailOtp: boolean;
    google: boolean;
    apple: boolean;
    mpesaConfigured: boolean;
    cardConfigured: boolean;
  };
  features: {
    shopCheckout: boolean;
    pushNotifications: boolean;
    inAppSubscriptionsCheckout: boolean;
  };
}
