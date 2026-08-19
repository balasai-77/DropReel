import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import type { Request, Response } from "express";
import { findPublishingJobByDeliveryToken } from "./db";
import { DROPREEL_UPLOAD_POST_CALLBACK_URL, fetchVerifiedPublicMedia, isDirectPublicVideo } from "./uploadPost";

export function hashDeliveryToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createTemporaryDeliveryUrl(token: string) {
  const configuredOrigin = process.env.DROPREEL_PUBLIC_BASE_URL?.trim();
  const origin = configuredOrigin || new URL(DROPREEL_UPLOAD_POST_CALLBACK_URL).origin;
  return new URL(`/api/media-delivery/${token}.mp4`, origin).toString();
}

export async function relayTemporaryVideo(req: Request, res: Response) {
  const token = req.params.token;
  if (!/^[A-Za-z0-9_-]{24,128}$/.test(token)) return res.status(404).end();

  const job = await findPublishingJobByDeliveryToken(hashDeliveryToken(token));
  if (!job?.deliverySourceUrl || !isDirectPublicVideo(job.deliverySourceUrl)) return res.status(404).end();

  try {
    const range = req.headers.range;
    const upstream = await fetchVerifiedPublicMedia(job.deliverySourceUrl, {
      method: req.method === "HEAD" ? "HEAD" : "GET",
      headers: range ? { Range: range } : undefined,
    });
    if (!upstream.ok && upstream.status !== 206) return res.status(502).json({ error: "Temporary media source is unavailable." });

    const contentType = upstream.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.startsWith("video/") && !contentType.includes("octet-stream")) {
      return res.status(415).json({ error: "Temporary media source is no longer a video." });
    }

    res.status(upstream.status === 206 ? 206 : 200);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Content-Disposition", "inline; filename=delivery.mp4");
    for (const header of ["content-length", "content-range", "accept-ranges"]) {
      const value = upstream.headers.get(header);
      if (value) res.setHeader(header, value);
    }

    if (req.method === "HEAD" || !upstream.body) return res.end();
    Readable.fromWeb(upstream.body as never).pipe(res);
  } catch (error) {
    console.warn("[TemporaryDelivery] Relay request failed:", error instanceof Error ? error.message : error);
    if (!res.headersSent) return res.status(502).json({ error: "Temporary media source is unavailable." });
    res.destroy();
  }
}
