# MiniGiggles Video Manager

A private workspace for [The MiniGiggles](https://www.facebook.com/theminigiggles). Connect a Supabase account, index original files on the Windows PC, then compare them with Page posts and historical exports. The dashboard opens with scan and matching counts. No sample statistics are seeded.

**Release status** — Requires a clean connected install, database migration, permission checks and staging verification before production use. Keep ENABLE_META_WRITES=false during development and testing. No live Page changes are needed for the checks below.

## Run locally

Use a current Node 22 LTS installation and npm. From PowerShell in the project root run

```powershell
Copy-Item .env.example .env.local
npm install
npm run lint
npm run typecheck
npm test
npm run build
npm run dev
```

Vite serves the client, and also answers search, status and AI drafts and ideas using the values in `.env.local`. Everything else, such as syncing, uploading and editing on Facebook, is refused locally. Use `npx vercel dev` with your linked project for all API functions. Without Supabase configuration the client shows setup instructions. The registry was unreachable during development. Generate and review package-lock.json on the first connected install and commit it before using npm ci. The tested offline build falls back to a meter chart if Recharts is absent. Normal installs include Recharts. Avoid copying node_modules across machines.

## Supabase setup

1. Create an isolated Supabase project. Apply [001_manager.sql](supabase/migrations/001_manager.sql) then [002_storage_cleanup.sql](supabase/migrations/002_storage_cleanup.sql) once in the SQL editor. Review the [RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage access policies](https://supabase.com/docs/guides/storage/security/access-control).
2. Enable email/password login. Disable public registration for this private manager. Create and confirm the operator's user in Auth. Add the production origin under Auth URL configuration. Each signed-in account can incur AI and Storage costs.
3. Set VITE_SUPABASE_URL to the HTTPS project URL and VITE_SUPABASE_ANON_KEY to its browser key. Set SUPABASE_SERVICE_ROLE_KEY only in the server environment. Never prefix secrets with VITE_. No Page token or AI key goes in the browser.
4. Check the private staging bucket's project size limit against your largest intended video. The browser uploads only explicitly selected files directly to an owner-prefixed object. Originals are never removed from disk. The worker supplies Meta a temporary signed URL. Verified and cancelled jobs trigger cleanup. An idle cron run removes leftover unqueued, published or cancelled objects older than 24 hours. Keep failed and uncertain copies for reconciliation.
5. Check two user sessions cannot see each other's rows or staging objects. No client should read facebook_connections, mutate upload_queue or invoke the worker RPCs. Browser-owned records are scoped by owner. The data column stores provider-specific JSON and derived features, with relational keys for matches and insight history. Some extension tables are reserved. Local fingerprints live with local_videos and Facebook fingerprints with facebook_posts.

## Visitor accounts and subscriptions

Run `supabase/migrations/003_visitors.sql` in the Supabase SQL editor before enabling public sign-ups. It marks the Facebook-connected account as admin, blocks every other account from the manager tables and adds likes and subscriber storage. Then run `supabase/migrations/004_signup_notices.sql` so the admin is notified of new registrations. Sign out and in again afterwards. Add the site origin to the allowed redirect URLs in Supabase Auth.

Send emails from **Subscribers** in the admin app. In [Resend](https://resend.com), verify the domain theminigiggles.com, create an API key with Full access and save it in Vercel as RESEND_API_KEY. Emails come from hello@theminigiggles.com, set in `server/mail.ts`. Sending copies the subscribers to a Resend list called "MiniGiggles subscribers" and sends one broadcast, with an unsubscribe link. The free plan covers 1,000 contacts.

## Facebook setup

Use a Meta developer app with Facebook Login and a Page operator account. Keep separate development and production credentials. Set APP_URL to the canonical HTTPS origin without a trailing slash and META_REDIRECT_URI to that origin followed by /api/callback. Register the exact URI in Login. Set META_APP_ID, META_APP_SECRET and META_GRAPH_API_VERSION. The example targets v27.0. Generate TOKEN_ENCRYPTION_KEY with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Store it securely. Rotating it requires a reconnect. Generate a different random value for CRON_SECRET.

Review access levels, app review and the operator's current Page tasks for pages_show_list, pages_read_engagement, pages_manage_posts, read_insights, pages_manage_engagement and pages_manage_metadata, plus business_management for Pages owned by a Meta Business portfolio. Only request permissions your configured use case can justify. See Meta's [accounts reference](https://developers.facebook.com/docs/graph-api/reference/user/accounts/), [published posts](https://developers.facebook.com/docs/graph-api/reference/page/published_posts/), [Page posts](https://developers.facebook.com/docs/pages-api/posts/), [video insights](https://developers.facebook.com/docs/graph-api/reference/video/video_insights/), [Page video creation](https://developers.facebook.com/docs/graph-api/reference/page/videos/) and [Reel publishing](https://developers.facebook.com/docs/video-api/guides/reels-publishing/). Availability depends on the Page, approved scopes, app and API version. Confirm each field against the approved app before enabling writes.

Open Facebook Videos, connect, select the intended Page and test. The connection displays grants and the exchanged user token expiry when available. Page tokens can lose access sooner. Disconnect clears stored credentials, leaving historical records intact. Use one Page per workspace for clean analytics. Switching the selected Page does not erase earlier imports.

Sync all walks published_posts using cursor pagination. Sync latest overlaps the last completion by a day. Refresh statistics revisits the full accessible set. Keep the browser open during sync. Resume interrupted cursors from Facebook Videos. Read retries are bounded. Publishing calls never retry blindly. Video and Reel lists are not fetched through GET /videos or GET /video_reels. Multi-attachment posts currently use the first recognized video. Metadata editing targets the Page post message and may be rejected, especially for posts created outside the app.

### Import and matching

Use video-only CSV or JSON with string IDs. Example headers follow.

```text
post_id,video_id,title,description,published_date,video_url,thumbnail,duration,width,height,views,reach,reactions,comments,shares,watch,avgWatch,language,category
```

Use ISO dates, seconds for duration and milliseconds for watch time. Preserve numeric IDs as strings. ZIP support reads JSON/CSV filenames containing posts, video or reel and resolves available media.uri entries inside the ZIP. Export layouts vary. Extract large archives into smaller parts before importing. Unknown layouts may require field mapping. Archive-only rows without post IDs cannot be edited or deleted through Meta.

In Chrome or Edge on Windows select a folder, then Scan. Use unique root folder names. The directory-input fallback needs reselection. Resume by reselecting the same folder. IndexedDB stores handles and metadata on this device. Clear site data on shared computers after use. An unchanged path, size and modification time reuses cached features. A completed rescan marks missing files, and moved files within the root can retain their identity by matching SHA-256. File creation time generally isn't exposed by browsers. Decoding uses browser video and Web Audio support. Unsupported codecs need a browser-compatible copy. No FFmpeg fallback is bundled.

Frames are normalized at 10, 30, 50, 70 and 90 percent of duration. A worker computes SHA-256, dHash, relative audio energy and matching scores. Large sets use candidate buckets with bounded fan-out. This trades some recall for speed. Low-information frames, similar intros and common names can mislead. Thumbnail comparison depends on URL availability and cross-origin permission. Import the original export for stronger evidence. Scores are heuristics, never proof of publication status. Review and link each post independently. Manual links persist. No missing record implies an unpublished clip.

Statistics exclude unavailable values. Reel plays are distinct from video views. Engagement uses reactions plus comments plus shares divided by reach. Publication charts group current lifetime counts. Daily changes credit deltas to the observation day, including gaps between syncs. There is no reconstruction of unobserved days. Best hours are descriptive means and can be skewed by a small sample.

## Video search

Set TINYFISH_API_KEY on the server to use Find Videos, and in `.env.local` to use it with `npm run dev`. It finds public Facebook videos through TinyFish web search and does not read Facebook directly. Each search uses three requests.

## AI setup

Set GEMINI_API_KEY, ANTHROPIC_API_KEY or OPENAI_API_KEY as needed. Pick an enabled vision model in Settings. Gemini receives sampled frames and optional mono WAV. Claude and OpenAI use OpenAI transcription when audio is available, requiring OPENAI_API_KEY. See [Gemini audio](https://ai.google.dev/gemini-api/docs/audio), [Claude vision](https://platform.claude.com/docs/en/build-with-claude/vision) and [OpenAI transcription](https://platform.openai.com/docs/guides/speech-to-text). Check current provider model IDs and billing. Set rate limits and spending caps before bulk analysis.

Analysis sends five JPEGs and supported audio only after confirmation. Audio is skipped on decode failure, large files or long recordings. Check consent and provider retention before sending media. Review Urdu and Punjabi transcripts, titles and scores manually. SEO scores are model judgments. Bulk controls act between clips. A generation and each saved draft create version records.

## Vercel deployment

Import this folder as a Vite project. Select a Node 22 runtime, npm install, npm run build and dist. Configure all environment variables from .env.example in the correct scopes. Leave ENABLE_META_WRITES false on preview and development. Redeploy after changing browser variables. The schedule `new-posts` in `vercel.json` calls /api/cron every 15 minutes, the shortest interval of the free plan. See [Vercel Schedules](https://vercel.com/docs/schedules). Verify /api/cron rejects requests without its bearer secret. Do not expose CRON_SECRET in a URL.

The queue stages files before scheduling. Cron claims one job per tick using SKIP LOCKED. Dispatch can lag under load. Selected slots default to Asia/Karachi. A rolling 24-hour cap also applies. If exceeded, retry later. An active-file unique index and per-job UUID restrict double submissions. Pausing affects waiting jobs. In-flight remote writes cannot be cancelled reliably. Verification searches the latest 50 published posts for the returned video ID. If the response is ambiguous, inspect Facebook and reconcile the stored job manually before further action. Never force an uncertain job back to queued without verifying the remote outcome. Review upload_history and notifications. The original stays live until separately deleted with its typed ID. Engagement cannot transfer.

## Release checklist

- Complete a clean install and run all four checks above. Exercise both light and dark layouts on desktop and mobile.
- Test sign-in, owner isolation, an interrupted read-only sync and import of a small real archive. Calibrate scores with confirmed pairs and unrelated clips.
- Test a representative 5,000-file folder on target hardware. Matching-only tests do not measure media decoding, storage quotas or network throughput.
- Validate queue transitions using mocked Meta responses, including connection loss after submission and cleanup failure. Keep live Facebook writes disabled throughout testing.
- Only enable production writes after a deliberate release decision and Page permission review. Detection and recommendations never trigger deletion.

## Google pages for videos

Off until **Settings, Google & SEO** is switched on with a domain. `api/seo.ts` then serves `/video/<title>-<number>`, `/cover/<number>.jpg`, `/clip/<number>.mp4`, `/sitemap.xml` and `/robots.txt`; while it is off, the sitemap and robots file answer 404 and the video pages carry `noindex`, so they can be opened from the list in Settings but not listed by Google. To enable it: add the domain to the Vercel project, enter it in Settings, switch it on, save, then add the domain to Google Search Console and submit the sitemap. Pages are cached for about a minute, so changes take a minute or two to show. The title, description and tags of a video are edited under **Facebook Videos**, Edit.
