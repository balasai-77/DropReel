import { z } from "zod";

const INSTAGRAM_REEL_PATH = /^\/reel\/([A-Za-z0-9_-]+)\/?$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);

export const importLinkSchema = z.object({
  sourceUrl: z.string().trim().url("Enter a complete public Instagram Reel or YouTube video URL."),
  topic: z.string().trim().max(600).optional(),
  aiProfileId: z.number().int().positive().optional(),
});

export type ValidatedPublicMedia = {
  platform: "instagram" | "youtube";
  sourceUrl: string;
  previewUrl: string;
  sourceTitle: string | null;
  sourceAuthor: string | null;
  sourceThumbnail: string | null;
  sourceDescription: string | null;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  aspectRatio: string | null;
  importStatus: "validated" | "needs_authorized_asset";
  publicAccessNotice: string;
};

function normalizeUrl(value: string) {
  const parsed = new URL(value);
  parsed.hash = "";
  return parsed;
}

function extractYouTubeId(url: URL) {
  if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] ?? null;
  if (url.pathname === "/shorts/" || url.pathname.startsWith("/shorts/")) {
    return url.pathname.split("/").filter(Boolean)[1] ?? null;
  }
  if (url.pathname === "/watch") return url.searchParams.get("v");
  if (url.pathname.startsWith("/embed/")) return url.pathname.split("/").filter(Boolean)[1] ?? null;
  return null;
}

async function validateYouTube(parsed: URL): Promise<ValidatedPublicMedia> {
  const videoId = extractYouTubeId(parsed);
  if (!videoId || !/^[A-Za-z0-9_-]{6,}$/.test(videoId)) {
    throw new Error("This YouTube URL does not identify a public video or Short.");
  }

  const sourceUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title: string | null = null;
  let author: string | null = null;

  try {
    const response = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(sourceUrl)}&format=json`, {
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      throw new Error("unavailable");
    }
    const data = (await response.json()) as { title?: string; author_name?: string };
    title = data.title ?? null;
    author = data.author_name ?? null;
  } catch {
    throw new Error("This content isn't publicly accessible. Please provide a public Reel or video URL.");
  }

  return {
    platform: "youtube",
    sourceUrl,
    previewUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    sourceTitle: title,
    sourceAuthor: author,
    sourceThumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    sourceDescription: "Imported from the public YouTube URL. DropReel keeps attribution and does not claim ownership of this source.",
    durationSeconds: null,
    width: 1920,
    height: 1080,
    aspectRatio: "16:9",
    importStatus: "needs_authorized_asset",
    publicAccessNotice: "Public YouTube metadata was verified. A publishable asset must still be authorized for use before delivery to Instagram.",
  };
}

async function validateInstagram(parsed: URL): Promise<ValidatedPublicMedia> {
  const match = parsed.pathname.match(INSTAGRAM_REEL_PATH);
  if (parsed.hostname !== "www.instagram.com" && parsed.hostname !== "instagram.com") {
    throw new Error("Only public Instagram Reel URLs and public YouTube videos or Shorts are supported.");
  }
  if (!match) {
    throw new Error("Please provide a public Instagram Reel URL in the form instagram.com/reel/... .");
  }

  const sourceUrl = `https://www.instagram.com/reel/${match[1]}/`;
  try {
    const response = await fetch(sourceUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; DropReel public-link validator)" },
      redirect: "follow",
      signal: AbortSignal.timeout(8_000),
    });
    const page = await response.text();
    const loginOnly = response.url.includes("/accounts/login") || /log in to instagram|login required|page isn't available/i.test(page);
    if (!response.ok || loginOnly) {
      throw new Error("not-public");
    }
  } catch {
    throw new Error("This content isn't publicly accessible. Please provide a public Reel or video URL.");
  }

  return {
    platform: "instagram",
    sourceUrl,
    previewUrl: `https://www.instagram.com/reel/${match[1]}/embed/captioned/`,
    sourceTitle: null,
    sourceAuthor: null,
    sourceThumbnail: null,
    sourceDescription: "Source attribution is retained. DropReel does not download protected content, bypass sign-in, or remove ownership marks.",
    durationSeconds: null,
    width: null,
    height: null,
    aspectRatio: null,
    importStatus: "needs_authorized_asset",
    publicAccessNotice: "Instagram public visibility must be confirmed by the embedded preview and your publishing authorization. Private, login-only, deleted, age-restricted, DRM-protected, and unavailable posts cannot be processed.",
  };
}

export async function validatePublicMediaLink(value: string): Promise<ValidatedPublicMedia> {
  const parsed = normalizeUrl(value);
  if (parsed.protocol !== "https:") {
    throw new Error("Only secure public HTTPS links are supported.");
  }

  if (YOUTUBE_HOSTS.has(parsed.hostname)) return validateYouTube(parsed);
  if (parsed.hostname === "www.instagram.com" || parsed.hostname === "instagram.com") return validateInstagram(parsed);

  throw new Error("Only public Instagram Reel URLs and public YouTube videos or Shorts are supported.");
}
