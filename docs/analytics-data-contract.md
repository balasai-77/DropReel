# Analytics Data Contract

DropReel’s deep analytics uses only metrics returned for a securely connected provider profile and its eligible Instagram account. It does not infer or fabricate reach, impressions, follower growth, retention, or engagement values when the provider has not returned those measurements.

## Primary provider metrics

Upload-Post documents profile analytics under `GET /api/analytics/{profile_username}` and describes profile metrics including followers, impressions, reach, profile views, time-series values, and selected Instagram demographic metrics. It also documents per-post analytics under `GET /api/uploadposts/post-analytics/{request_id}` or by platform post ID, plus cached snapshots for metrics previously read. [1]

## Instagram availability limits

Instagram insights apply to professional accounts and some account metrics may be unavailable below 100 followers. Metrics can also be unavailable or empty rather than zero. DropReel therefore presents an explicit metric-availability state and bases recommendations only on available data. [2]

## Recommendation boundary

The recommendation engine ranks operational opportunities from observed publishing history and any returned provider metrics. It must label recommendations as signals or tests rather than predictions, and it must not claim a guaranteed increase in reach, followers, or virality.

## References

[1]: https://docs.upload-post.com/api/reference/ "Upload-Post API Reference"
[2]: https://developers.facebook.com/documentation/instagram-platform/insights "Meta — Instagram Insights"
