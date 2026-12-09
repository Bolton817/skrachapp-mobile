/**
 * Cloudinary / R2 media URL helpers mirrored from webapp/src/lib/cloudinary-media.ts.
 * Ensures thumbnails and video posters load cleanly on mobile without downloading full videos.
 */
export function isCloudinaryUrl(url?: string | null): boolean {
  return Boolean(url && url.includes("res.cloudinary.com"));
}

export function optimizeImageUrl(
  url?: string | null,
  options: { width?: number; quality?: string } = {}
): string | null {
  if (!url) return null;
  const clean = url.trim();
  if (!clean) return null;
  if (!isCloudinaryUrl(clean) || !clean.includes("/upload/")) {
    return clean;
  }

  const width = options.width ?? 600;
  const quality = options.quality ?? "auto:good";
  const transform = `f_auto,q_${quality},w_${width},c_limit`;
  return clean.replace("/upload/", `/upload/${transform}/`);
}

export function getVideoPosterUrl(url?: string | null, width = 480): string | null {
  if (!url) return null;
  const clean = url.trim();
  if (!clean) return null;
  if (isCloudinaryUrl(clean) && clean.includes("/video/upload/")) {
    return clean
      .replace("/video/upload/", `/video/upload/so_0,f_jpg,q_auto:good,w_${width},c_limit/`)
      .replace(/\.(mp4|mov|webm)(\?.*)?$/i, ".jpg");
  }
  return clean;
}

export function formatShortDate(dateInput?: string | Date | null): {
  day: string;
  month: string;
  full: string;
} {
  if (!dateInput) {
    return { day: "--", month: "TBD", full: "Date TBD" };
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    return { day: "--", month: "TBD", full: "Date TBD" };
  }
  return {
    day: d.getDate().toString().padStart(2, "0"),
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
    full: d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
  };
}
