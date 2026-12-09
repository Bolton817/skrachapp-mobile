import { apiFetch } from "@/lib/api-client";

export type R2UploadScope =
  | "media"
  | "reel"
  | "artwork"
  | "shop"
  | "avatar"
  | "cover"
  | "artist-application"
  | "admin"
  | "temp-artists";

interface PresignResponse {
  uploadUrl: string;
  publicUrl: string;
  key: string;
  contentType?: string;
}

export interface UploadLocalFileParams {
  uri: string;
  scope: R2UploadScope;
  fileName?: string;
  mimeType?: string | null;
  fileSize?: number;
  folder?: string;
}

function guessMimeType(uri: string, provided?: string | null): string {
  if (provided && provided.includes("/")) return provided;
  const lower = uri.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".webm")) return "video/webm";
  return "image/jpeg";
}

function guessFileName(uri: string, provided?: string): string {
  if (provided && provided.trim()) return provided.trim();
  const segments = uri.split("/");
  const last = segments[segments.length - 1];
  return last && last.includes(".") ? last : `upload-${Date.now()}.jpg`;
}

/**
 * Uploads a local image or video URI directly from the mobile device to
 * Cloudflare R2 using the webapp's POST /api/upload/presign endpoint.
 */
export async function uploadLocalFileToR2(
  params: UploadLocalFileParams
): Promise<{ publicUrl: string; key: string; contentType: string; size: number }> {
  const localResponse = await fetch(params.uri);
  const blob = await localResponse.blob();

  const contentType = guessMimeType(params.uri, params.mimeType || blob.type);
  const fileName = guessFileName(params.uri, params.fileName);
  const fileSize = params.fileSize && params.fileSize > 0 ? params.fileSize : blob.size;

  if (!fileSize || fileSize <= 0) {
    throw new Error("Could not determine file size for upload.");
  }

  const presigned = await apiFetch<PresignResponse>("/api/upload/presign", {
    method: "POST",
    body: {
      scope: params.scope,
      fileName,
      fileSize,
      contentType,
      ...(params.folder ? { folder: params.folder } : {}),
    },
  });

  const putResponse = await fetch(presigned.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": presigned.contentType || contentType,
    },
    body: blob,
  });

  if (!putResponse.ok) {
    throw new Error(`Upload to storage failed (HTTP ${putResponse.status}).`);
  }

  return {
    publicUrl: presigned.publicUrl,
    key: presigned.key,
    contentType: presigned.contentType || contentType,
    size: fileSize,
  };
}
