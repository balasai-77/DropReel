# Upload-Post OAuth and Publishing Integration

DropReel uses Upload-Post’s documented white-label profile flow rather than collecting any Instagram credentials. A profile is created with `POST /api/uploadposts/users`, then the server requests a single-use account-linking URL from `POST /api/uploadposts/users/generate-jwt`. The returned `access_url` is opened for the user, where Upload-Post handles the Instagram OAuth flow and encrypted token storage.

After return, DropReel checks `GET /api/uploadposts/users/{username}` and treats `profile.social_accounts.instagram` as the authoritative connection state. The API key is server-only and uses the documented `Authorization: Apikey <key>` header.

Instagram Reel publishing uses `POST /api/upload` with the Upload-Post profile identifier, `platform[]=instagram`, `media_type=REELS`, a title/caption, and a publicly reachable direct video URL. A social post page URL is retained for attribution and preview but is not presented as a publishable media file; publishing preflight requires a direct `.mp4`, `.mov`, or `.webm` URL.

## Sources

- [Upload-Post Whitelabel Social Media API](https://www.upload-post.com/whitelabel/)
- [Upload-Post User Profiles API](https://docs.upload-post.com/api/user-profiles/)
- [Upload-Post Instagram Upload API](https://www.upload-post.com/platforms/instagram/)
