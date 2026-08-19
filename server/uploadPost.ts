import { z } from "zod";

const PROVIDER_BASE_URL = "https://api.upload-post.com/api";
export const DROPREEL_UPLOAD_POST_CALLBACK_URL = "https://reelflow-6reowvbq.manus.space/?provider_connected=instagram";

export function getUploadPostRedirectUrl() {
  const configured = process.env.UPLOAD_POST_REDIRECT_URL?.trim();
  return configured || DROPREEL_UPLOAD_POST_CALLBACK_URL;
}

const instagramAccountSchema = z.object({
  username: z.string().optional(),
  display_name: z.string().optional(),
  social_images: z.string().url().optional(),
}).nullable().optional();

const profileSchema = z.object({
  username: z.string(),
  social_accounts: z.object({ instagram: instagramAccountSchema }).passthrough().default({}),
}).passthrough();

const providerResponseSchema = z.object({
  success: z.boolean().optional(),
  message: z.string().optional(),
  request_id: z.string().optional(),
  job_id: z.string().optional(),
  status: z.string().optional(),
  post_url: z.string().url().optional(),
  access_url: z.string().url().optional(),
  duration: z.string().optional(),
  profile: profileSchema.optional(),
  results: z.record(z.string(), z.unknown()).optional(),
}).passthrough();

export class UploadPostError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "UploadPostError";
  }
}

export type ProviderInstagramAccount = {
  username: string;
  displayName: string;
  imageUrl?: string;
};

export function providerProfileUsername(userId: number) {
  return `dropreel_${userId}`;
}

export function mapProviderStatus(value: string | undefined): "scheduled" | "processing" | "published" | "failed" {
  const normalized = value?.toLowerCase() ?? "";
  if (["published", "complete", "completed", "success", "succeeded"].includes(normalized)) return "published";
  if (["failed", "error", "rejected", "cancelled"].includes(normalized)) return "failed";
  if (["scheduled", "queued"].includes(normalized)) return "scheduled";
  return "processing";
}

export function isDirectPublicVideo(url: string) {
  try {
    const parsed = new URL(url);
    return /^https:$/.test(parsed.protocol) && /\.(mp4|mov|webm)(?:$|\?)/i.test(`${parsed.pathname}${parsed.search}`);
  } catch {
    return false;
  }
}

function isPrivateAddress(address: string) {
  if (address === "::1" || address === "0.0.0.0") return true;
  if (address.startsWith("fc") || address.startsWith("fd") || address.startsWith("fe80")) return true;
  if (isIP(address) !== 4) return false;
  const [first, second] = address.split(".").map(Number);
  return first === 10 || first === 127 || first === 0 || (first === 169 && second === 254) || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

export async function assertPublicMediaOrigin(url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new UploadPostError("Use an HTTPS public media URL for publishing.");
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".local")) throw new UploadPostError("Use a publicly reachable media URL, not a local address.");
  if (isIP(hostname) && isPrivateAddress(hostname)) throw new UploadPostError("Use a publicly reachable media URL, not a private network address.");
  try {
    const addresses = await lookup(hostname, { all: true });
    if (addresses.some(({ address }) => isPrivateAddress(address))) throw new UploadPostError("Use a publicly reachable media URL, not a private network address.");
  } catch (error) {
    if (error instanceof UploadPostError) throw error;
    throw new UploadPostError("The media host could not be resolved publicly. Use a publicly reachable direct video URL.");
  }
}

export async function fetchVerifiedPublicMedia(url: string, init: RequestInit) {
  let currentUrl = url;
  for (let redirectCount = 0; redirectCount < 4; redirectCount += 1) {
    await assertPublicMediaOrigin(currentUrl);
    const response = await fetch(currentUrl, { ...init, redirect: "manual", signal: AbortSignal.timeout(10_000) });
    if (response.status < 300 || response.status >= 400) return response;
    const location = response.headers.get("location");
    if (!location) throw new UploadPostError("The direct media URL redirected without a valid destination.");
    currentUrl = new URL(location, currentUrl).toString();
  }
  throw new UploadPostError("The direct media URL redirected too many times.");
}

function providerMessage(status: number, body: unknown, fallback: string) {
  const bodyMessage = typeof body === "object" && body && "message" in body ? String(body.message) : "";
  if (status === 401 || status === 403) return "Upload-Post rejected the provider key or this feature is unavailable on the current plan. Check the server-side provider account.";
  if (status === 404) return "The Upload-Post profile was not found. Start the secure Instagram connection again.";
  return bodyMessage || fallback;
}

export class UploadPostService {
  private readonly apiKey = process.env.UPLOAD_POST_API_KEY;

  isConfigured() {
    return Boolean(this.apiKey);
  }

  private headers(contentType?: "json") {
    if (!this.apiKey) throw new UploadPostError("Upload-Post is not configured. Add the server-side provider key before connecting or publishing.");
    return {
      Authorization: `Apikey ${this.apiKey}`,
      ...(contentType === "json" ? { "Content-Type": "application/json" } : {}),
    };
  }

  private async request(path: string, init: RequestInit, fallback: string) {
    const response = await fetch(`${PROVIDER_BASE_URL}${path}`, init);
    const json = (await response.json().catch(() => ({}))) as unknown;
    if (!response.ok) throw new UploadPostError(providerMessage(response.status, json, fallback), response.status);
    return providerResponseSchema.parse(json);
  }

  async getProfile(username: string) {
    const result = await this.request(`/uploadposts/users/${encodeURIComponent(username)}`, { headers: this.headers() }, "Unable to retrieve the Upload-Post profile.");
    if (!result.profile) throw new UploadPostError("Upload-Post returned an incomplete connection profile.");
    return result.profile;
  }

  async ensureProfile(username: string) {
    try {
      return await this.getProfile(username);
    } catch (error) {
      if (!(error instanceof UploadPostError) || error.status !== 404) throw error;
      const result = await this.request("/uploadposts/users", {
        method: "POST",
        headers: this.headers("json"),
        body: JSON.stringify({ username }),
      }, "Unable to create the Upload-Post profile.");
      if (!result.profile) throw new UploadPostError("Upload-Post did not return the new profile.");
      return result.profile;
    }
  }

  async createInstagramConnectUrl(input: { username: string; redirectUrl?: string }) {
    await this.ensureProfile(input.username);
    const result = await this.request("/uploadposts/users/generate-jwt", {
      method: "POST",
      headers: this.headers("json"),
      body: JSON.stringify({
        username: input.username,
        redirect_url: input.redirectUrl,
        platforms: ["instagram"],
        show_calendar: false,
        connect_title: "Connect your Instagram account to DropReel",
        connect_description: "Authorize Instagram securely with Upload-Post. DropReel never receives your password.",
        redirect_button_text: "Return to DropReel",
      }),
    }, "Unable to create a secure Instagram connection link.");
    if (!result.access_url) throw new UploadPostError("Upload-Post did not return a secure connection URL.");
    return { accessUrl: result.access_url, expiresIn: result.duration ?? "48h" };
  }

  extractInstagramAccount(profile: z.infer<typeof profileSchema>): ProviderInstagramAccount | null {
    const instagram = profile.social_accounts.instagram;
    if (!instagram || typeof instagram !== "object") return null;
    const username = instagram.username ?? profile.username;
    return {
      username,
      displayName: instagram.display_name ?? instagram.username ?? "Connected Instagram account",
      imageUrl: instagram.social_images,
    };
  }

  async getConnectedInstagramAccount(username: string) {
    const profile = await this.getProfile(username);
    return this.extractInstagramAccount(profile);
  }

  async getProfileAnalytics(username: string) {
    const response = await fetch(`${PROVIDER_BASE_URL}/analytics/${encodeURIComponent(username)}`, { headers: this.headers() });
    const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) throw new UploadPostError(providerMessage(response.status, json, "Unable to retrieve account analytics from Upload-Post."), response.status);
    return json;
  }

  async getPostAnalytics(requestId: string) {
    const response = await fetch(`${PROVIDER_BASE_URL}/uploadposts/post-analytics/${encodeURIComponent(requestId)}`, { headers: this.headers() });
    const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) throw new UploadPostError(providerMessage(response.status, json, "Unable to retrieve post analytics from Upload-Post."), response.status);
    return json;
  }

  async getInstagramReadiness(username: string) {
    if (!this.isConfigured()) return { ready: false as const, account: null, reason: "Upload-Post is not configured on the server." };
    try {
      const account = await this.getConnectedInstagramAccount(username);
      if (!account) return { ready: false as const, account: null, reason: "Instagram is not connected yet. Complete the secure Upload-Post connection flow." };
      return { ready: true as const, account, reason: null };
    } catch (error) {
      return { ready: false as const, account: null, reason: error instanceof Error ? error.message : "Unable to verify Instagram connection readiness." };
    }
  }

  async verifyPublicVideo(videoUrl: string) {
    let response = await fetchVerifiedPublicMedia(videoUrl, { method: "HEAD" });
    if (response.status === 405 || response.status === 403) {
      response = await fetchVerifiedPublicMedia(videoUrl, { method: "GET", headers: { Range: "bytes=0-1" } });
    }
    if (!response.ok && response.status !== 206) throw new UploadPostError(`The direct media URL is not publicly reachable (HTTP ${response.status}).`);
    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.startsWith("video/") && !contentType.includes("octet-stream")) {
      throw new UploadPostError("The direct media URL is reachable but did not return a video content type.");
    }
    return { contentType, contentLength: response.headers.get("content-length") };
  }

  async preflightReel(input: { providerUserId: string; videoUrl: string; scheduledFor?: Date | null }) {
    const account = await this.getConnectedInstagramAccount(input.providerUserId);
    if (!account) throw new UploadPostError("Instagram is not connected yet. Select Connect Instagram and complete the authorized Upload-Post flow.");
    if (!isDirectPublicVideo(input.videoUrl)) {
      throw new UploadPostError("Publishing requires a publicly reachable direct video URL ending in .mp4, .mov, or .webm. A Reel page link is not a publishable media file.");
    }
    if (input.scheduledFor && input.scheduledFor.getTime() <= Date.now()) {
      throw new UploadPostError("Choose a future publish time for a scheduled Reel.");
    }
    const media = await this.verifyPublicVideo(input.videoUrl);
    return { account, directVideo: true, media };
  }

  async submitReel(input: {
    providerUserId: string;
    videoUrl: string;
    caption: string;
    scheduledFor?: Date | null;
    timezone: string;
  }) {
    await this.preflightReel(input);
    const payload = new FormData();
    payload.set("user", input.providerUserId);
    payload.append("platform[]", "instagram");
    payload.set("video", input.videoUrl);
    payload.set("title", input.caption);
    payload.set("instagram_title", input.caption);
    payload.set("media_type", "REELS");
    payload.set("share_to_feed", "true");
    payload.set("async_upload", "true");
    if (input.scheduledFor) payload.set("scheduled_date", input.scheduledFor.toISOString());
    payload.set("timezone", input.timezone);
    return this.request("/upload", { method: "POST", headers: this.headers(), body: payload }, "The publishing provider rejected this Reel request.");
  }

  async getRequestStatus(requestId: string) {
    const key = requestId.startsWith("job_") ? "job_id" : "request_id";
    return this.request(`/uploadposts/status?${key}=${encodeURIComponent(requestId)}`, { headers: this.headers() }, "Unable to refresh the publishing provider status.");
  }
}

export const uploadPostService = new UploadPostService();
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
