# Publishing Provider Evaluation

## Decision context

DropReel needs a provider that can manage Instagram account authorization, accept a publicly hosted video URL or a file, publish Reels, schedule posts, and report delivery status. The provider integration must run only from the server and must not provide a path to bypass a platform’s privacy, authentication, DRM, or access controls.

| Provider | Relevant documented capability | Integration consideration |
| --- | --- | --- |
| Ayrshare | Supports Instagram posts, Reels, scheduling, multiple managed profiles, and public-media URLs. Its documentation notes that Meta’s crawler must be able to fetch the media URL and that Instagram accounts must be Business or Creator accounts connected to a Facebook Page. | Suitable for a multi-user SaaS-style adapter, but requires provider account and API credentials. |
| Upload-Post | Documents a REST upload endpoint for Reels, Stories, carousels, public video URLs, cover URLs, scheduling, and upload-status polling. It manages the provider-level connection flow. | Preferred initial adapter because its documented surface maps closely to DropReel’s Reel-focused publishing journey. |
| Postiz | Supports Reels and scheduling but its documented integrations require an app-level Meta configuration or self-hosted deployment. | Better suited to a dedicated scheduler deployment rather than a minimal managed API integration. |

## Implementation boundary

The first implementation will model a provider-agnostic publishing adapter. The default UI copy will refer to a **publishing provider** rather than falsely claiming that an Instagram account is already connected. A live provider call will activate only when the project owner has supplied a provider API key and configured their provider workspace.

## References

1. https://www.ayrshare.com/docs/apis/post/social-networks/instagram
2. https://www.upload-post.com/platforms/instagram/
3. https://docs.postiz.com/self-host/providers/instagram
