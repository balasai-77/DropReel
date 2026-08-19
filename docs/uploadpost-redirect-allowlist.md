# Upload-Post Redirect Allowlist

DropReel’s Upload-Post authorization flow must use the following stable production callback URL:

```text
https://reelflow-6reowvbq.manus.space/?provider_connected=instagram
```

Add this exact URL to the Upload-Post redirect URL allowlist for the API project that owns `UPLOAD_POST_API_KEY`. Do not allowlist the transient Cloud Run deployment URL, local preview hosts, or any URL containing a generated `a.run.app` subdomain.

After allowlisting the URL, use **Connect Instagram** in DropReel again. Upload-Post handles the account login and returns the user to this callback, where DropReel can synchronize the connected profile.
