import { z } from "zod";

const PROVIDER_BASE_URL = "https://api.upload-post.com/api";

const providerResponseSchema = z.object({
  success: z.boolean().optional(),
  message: z.string().optional(),
  request_id: z.string().optional(),
  job_id: z.string().optional(),
  status: z.string().optional(),
  post_url: z.string().url().optional(),
}).passthrough();

export function mapProviderStatus(value: string | undefined): "scheduled" | "processing" | "published" | "failed" {
  const normalized = value?.toLowerCase() ?? "";
  if (["published", "complete", "completed", "success", "succeeded"].includes(normalized)) return "published";
  if (["failed", "error", "rejected", "cancelled"].includes(normalized)) return "failed";
  if (["scheduled", "queued"].includes(normalized)) return "scheduled";
  return "processing";
}

export class UploadPostService {
  private readonly apiKey = process.env.UPLOAD_POST_API_KEY;

  isConfigured() {
    return Boolean(this.apiKey);
  }

  private headers() {
    if (!this.apiKey) throw new Error("Upload-Post is not configured. Add the server-side provider key before publishing.");
    return { Authorization: `Bearer ${this.apiKey}`, "x-api-key": this.apiKey };
  }

  async submitReel(input: {
    providerUserId: string;
    videoUrl: string;
    caption: string;
    scheduledFor?: Date | null;
    timezone: string;
  }) {
    const payload = new FormData();
    payload.set("user", input.providerUserId);
    payload.append("platform[]", "instagram");
    payload.set("video", input.videoUrl);
    payload.set("title", input.caption);
    payload.set("instagram_title", input.caption);
    payload.set("media_type", "REELS");
    payload.set("async_upload", "true");
    if (input.scheduledFor) payload.set("scheduled_date", input.scheduledFor.toISOString());
    payload.set("timezone", input.timezone);

    const response = await fetch(`${PROVIDER_BASE_URL}/upload`, {
      method: "POST",
      headers: this.headers(),
      body: payload,
    });
    const json = (await response.json().catch(() => ({}))) as unknown;
    if (!response.ok) {
      const message = typeof json === "object" && json && "message" in json ? String(json.message) : "The publishing provider rejected this request.";
      throw new Error(message);
    }
    return providerResponseSchema.parse(json);
  }

  async getRequestStatus(requestId: string) {
    const response = await fetch(`${PROVIDER_BASE_URL}/uploadposts/status?request_id=${encodeURIComponent(requestId)}`, {
      headers: this.headers(),
    });
    const json = (await response.json().catch(() => ({}))) as unknown;
    if (!response.ok) throw new Error("Unable to refresh the publishing provider status.");
    return providerResponseSchema.parse(json);
  }
}

export const uploadPostService = new UploadPostService();
