# Project history

Newest information first. Last updated 2026-12-30.

## 2027-01-02: share a video to groups (admin only)

- A share button on each video card and video page opens a window (`src/SharePanel.tsx`): pick Facebook or WhatsApp groups, write a caption, send now or schedule.
- Neither Facebook nor WhatsApp lets a website post into a group, so the admin presses Post there; the window copies the text and opens each group.
- A scheduled share sends an email to the admin's sign-in address when due (`/api/cron`, every 15 minutes). Groups and shares are kept in `sync_jobs` (`server/shares.ts`).

## 2026-12-30: larger video covers undone

- The owner asked to cancel the larger covers (commit 9418fb0, reverted in 1b6f770). `/cover/….jpg` works as before; most are still 160×284.

## 2026-12-30: site audit, and headings on two pages

- Checked the sitemap (1,081 videos): every video is within 5 clicks of the home page. No broken status, canonical or duplicate title in a sample of 91 pages.
- `/terms` and `/privacy` now have a heading before their scripts run (`vite.config.ts`).
- 73 pages had been shown in Google results. The site is new, so look again in a few weeks.

## 2026-12-30: Google can fetch the videos

- Search Console showed 2 videos indexed and 939 not. The cause found: `/clip/…` forwarded to Facebook's video server, whose robots.txt blocks Googlebot.
- Google's crawlers now get the file through `/clip/` itself (`server/clip.ts`); visitors are still forwarded to Facebook. It uses some Vercel bandwidth.
- Check Video indexing in Search Console again in 2 to 4 weeks.

## 2026-12-30: titles, descriptions, structured data and story links

- A video page adds "| MiniGiggles" to its title only when the whole fits in 60 letters (`videoTitle` in `server/seo.ts`).
- Its description drops lines with links or "subscribe" and no longer begins by repeating the title.
- `/videos`, `/topics`, `/stories` and the other main pages have structured data; category pages link to the stories of their videos.
- Search Console data for theminigiggles.com was not available: the connected account does not list it.

## 2026-12-30: live visitor counter for the admin

- A round counter among the floating buttons shows the signed-in admin how many pages of the website are on screen now (`src/presence.ts`, Supabase Realtime presence, nothing saved). The admin's own pages are not counted; two tabs or windows of one visitor count as two.
- The channel is public, so someone who reads the code could get the number too. It holds only random keys. Making it private needs Realtime rules in the database.
- Supabase limits how many can be connected at once (200 on the free plan).

## 2026-12-30: top videos on Analytics

- The admin's Analytics page starts with up to 12 cards: the videos posted in the last 14 days, most viewed first, with links to the website page and Facebook. It is not "views gained in 14 days".

## 2026-12-30: an address for every admin page

- Each page of the admin app has its own address: `/login` is the Dashboard, then `/login/analytics`, `/login/facebook-videos` and so on (`slugs` in `src/App.tsx`). A new page needs an entry there.
- The app no longer remembers the last page in the browser: the address decides.

## 2026-12-30: view counts for the admin

- A signed-in admin sees each video's Facebook views on every video card and on the video page, under the title. The counts are those of the last sync.
- They come from the `views` action of `api/manage.ts`, which refuses everyone else. The public feed still carries no counts.

## 2026-12-30: suggestion cards

- `src/Picks.tsx` suggests a video after 1 minute, then every 2 minutes, at most 3 times per visit, a cartoon friend and a trending video in turn. The X stops them for the visit.
- The friends (Guddu, Ayesha and so on) are cartoon characters and the card says so. The owner asked for "somebody likes this video" notices with made-up names; those were not built, because visitors would take them for real people.

## 2026-12-30: Top viewed on the Videos page

- A **Top viewed** button in the sort row of `/videos` shows the `popular` list: the 24 most watched videos with at least 100 views. View counts are not shown.

## 2026-12-30: glowing sun on the home page

- The round shape behind the home headline (`.b3`) is a sun with turning rays and a breathing halo. At night it is a crescent moon with a blue glow and twinkling stars. CSS only, at the end of `src/site.css`. Still for people who switched movement off. On scrolling down it sinks and grows (`src/Site.tsx`, next to the hero layers).

## 2026-12-30: pages Google can read without scripts

- `/videos` is made by the server (`videosPage` in `server/seo.ts`), 24 videos a page: `/videos/2` and so on. Topics too: `/topic/food/2`. No `videos.html` is built, or Vercel would serve it instead.
- "Show more" on those lists is a link to the next page. A plain click still shows the videos on the spot.
- Topics, Stories, Gallery, About and Contact arrive with their text (`pageBody`, filled in `vite.config.ts`).
- The home page links to the 8 newest videos of the time it was built: the build asks the live site. They are renewed with every push.
- Server copies of list pages are served for up to a day while a new one is made.

## 2026-12-28: broken thumbnails

- The public list gave out Facebook's picture addresses, which expire. 29 of the 69 videos on the home list answered 403. It now gives `/cover/<id>.jpg` (`allPosts` in `server/public.ts`).
- The admin app still shows Facebook's addresses.

## 2026-12-28: day and night switch

- A sun and moon switch in the header turns the whole public site dark. Day is the default; the choice is kept in the visitor's browser (`localStorage`, `night`).
- `public/theme.js` puts it on before the page is drawn. The colours are at the end of `src/site.css`, with short copies for the first look (`night` in `server/seo.ts`) and `public/404.html`. A new page colour needs a night value too.
- The admin app keeps its own dark button.

## 2026-12-25: snow on the public pages

- `public/snow.js` draws gentle snow with wind over every public page, the 404 pages included. Not in the admin app, and not for people who switched movement off.
- It is loaded from `index.html`, `server/seo.ts`, `public/404.html` and `api/seo.ts`. To end the snow after winter, remove those four script tags and the file, and set the count in `tests/seo.test.ts` back to 3.
- Clicks go through it. A phone (shorter side under 600 px) shows 30 flakes, a computer up to 200. The owner asked for heavier snow and more wind (counts, size, speed and wind are in `public/snow.js`).

## 2026-12-24: new Google Analytics code

- The website now sends its visits to `G-9SGV8JRRZH`, a Google Analytics stream made for theminigiggles.com. Before, it was `G-5FE97B2M3M`, whose numbers stay there.

## 2026-12-24: Analytics page and link maker

- New **Analytics** page in the admin app with a button to Google Analytics, a short guide to its reports, and a link maker. The numbers stay in Google Analytics, because the owner did not want to add an API key.
- The link maker adds `utm_` notes to a link, so Google Analytics knows where it was placed. Old video addresses keep these notes when they forward to the new address.

## 2026-12-24: videos deleted on Facebook leave the website

- Before, only a deletion in the admin app was noticed. Now every check for new posts (a visit, at most every 2 minutes, and the schedule every 15 minutes) also looks for deleted ones: `checkGone` in `server/gone.ts`.
- Facebook keeps the post of a deleted Reel in its list for a while (seen live), so the video itself is asked about: the newest 20 at every check and 10 older ones in turn, all of them in about a day. Error 100 means it is gone. If no video at all can be read, nothing is removed.
- Posts missing from Facebook's list (also pictures) are found by comparing the newest 100, plus one older group of 100 that moves on each time. They go only if Facebook answers error 100 for the post too.
- The places are kept in `sync_jobs` under `<page>:gone`. A removed post is marked `deleted` and `gone`, and a copy goes to Deleted history. If it is restored on Facebook, it comes back.
- The page then answers 404 and leaves the lists, categories and sitemap. `forget` in `server/cached.ts` clears Vercel's copies by tag (`@vercel/functions`). A visitor's own browser may keep a picture for up to a day.

## 2026-12-24: no Urdu script on the website

- The website is in English. 15 videos had a title and description in Urdu or Punjabi script; they are English now (`server/texts.ts`), with the same addresses and tags. A test keeps that script out of the file.
- `latin` in `server/public.ts` leaves lines in Urdu script out of the texts of pictures. Facebook and the database are unchanged.
- About 1,000 other videos have titles in Urdu written with English letters. They are unchanged.
- A new video with a Facebook title in Urdu script would still show it. Write an English text for it under Facebook Videos.

## 2026-12-24: TikTok and Instagram open in their apps

- On phones the two round buttons open the app (`src/apps.ts`). Android gets an `intent:` address with the website as fallback, iPhones a normal link in the same tab. Computers still get a new tab.
- Inside the Facebook, Instagram or TikTok browser the normal link is kept, because `intent:` addresses often fail there.
- The Android app names are `com.zhiliaoapp.musically` (TikTok) and `com.instagram.android`. The TikTok app for East and Southeast Asia and the Lite apps have other names, so there the website opens.
- Tested only in a simulated phone, not with the real apps.

## 2026-12-24: calm start on phones

- The page the server sends first now has the same header, menu button and play button as the finished page, so nothing jumps when the scripts are ready. On the video page everything stays within 1 pixel (320 to 768 wide, measured locally).
- That first look is `plain` and `top` in `server/seo.ts`. It must come after `app.css` in the head, or the admin's `header` rules win. `vite.config.ts` puts it there for the built pages. A change to the public header needs the same change in `plain`.
- The menu opens before the scripts have run (a checkbox, no script).
- The big play button is in the middle of the video. The browser's own controls appear after the first start.
- On phones "Follow us" is the last item in the menu, and autoplay is a button under the video.
- The fonts are only in `public/fonts/` (the copies in `src/fonts/` are gone) and are kept for a year. A changed font needs a new file name.

## 2026-12-24: faster home page

- The home page asks for `/api/site?home` (`homeOnly` in `server/public.ts`): about 68 videos, 26 KB instead of 364 KB. The whole list is loaded only for sorting, "Reset" or another page.
- Vercel answers `?home` from a saved copy for up to a day and makes a new one in the background. If the copy was older than 5 minutes, the page asks again after 6 seconds.
- The older videos in the carousel are a new choice of 32 each day until the whole list is loaded.
- On localhost `vite.config.ts` cuts the short list from the live list.
- Live since commit c28079e. Measured there: the saved copy answers in about 0.2 seconds, also when it is old. The hero pictures were ready after 1.8 to 2.9 seconds (4.7 before, one measurement, only until they appeared). The first request after a push took 3.2 seconds.

### Where things stand (end of 2026-12-24)

- Live: new logo, comedy texts and categories (commit f56aeed), faster home page (c28079e).
- Open: the second full design check of all pages at the sizes between phone and computer.
- Open: whether sharing to Facebook from the website works. It needs a try with the owner's login.
- Open: most covers show children, so the site can still look like a kids' site. Videos with adult characters would help.
- Idea: the other pages still load the whole list of videos (364 KB).

## 2026-12-24: comedy for everyone, new home page and polish

- MiniGiggles now presents itself as comedy for all ages. Kids videos are one category ("Funny Kids"). Titles and descriptions are in `server/heads.ts`, all other words in `src/words.ts`.
- 22 categories in `server/topics.ts`. Old addresses and hashtags still work. "Trending Videos" (`/topic/trending`) has no hashtag: real Facebook views decide.
- `ranks` in `server/public.ts` makes the lists `trending` (last 60 days, views per day) and `popular` (most views). A video needs 100 views. View counts are not published.
- On the website `#FunnyKids` shows as `#FunnyVideos`, except in the Funny Kids category. Facebook and the database are unchanged.
- Video pages have a path (Home, Videos, category), and `VideoObject` plus `BreadcrumbList` for Google.
- The hero shows the four newest videos as a hand of cards (`Hand` in `src/Site.tsx`). It replaced the slider. "Latest Funny Videos" goes on with the next four, so nothing appears twice.
- `public/404.html` is the page for unknown addresses. Unknown `/video/`, `/topic/` and `/story/` addresses still get the plain one from `api/seo.ts`.
- `public/share.jpg` was remade with the new headline.
- New logo from the owner's picture (boy, yellow and white bubble letters, coral smile): `public/mark.webp` (round mark), `public/logo.webp` (whole logo, footer and 404), all icons, and `fredoka-logo.woff2`, which holds only the letters of "MiniGiggles". `favicon.svg` is the old logo and no longer linked.

## 2026-12-24: icon and home page on Google

- Icon files for Google and phones in `public/`: `favicon.ico`, `favicon-96.png`, `apple-touch-icon.png`, `icon-512.png`, all made from `favicon.svg`. Google can take days or weeks to show a new icon.
- New home title and description in `server/heads.ts`. The old defaults saved in Settings are ignored (`homeHead`); any other text written there wins.
- The built home page holds its heading, topics and stories as text (`homeBody` in `server/seo.ts`), so Google does not find an empty page.

## 2026-12-24: moving titles

- `src/Title.tsx` is the title of every inner page: words hop, a line is drawn under the last word, emojis wiggle for about three seconds. It stands still for people who switched movement off.

## 2026-12-24: share buttons

- They always share the live address. From localhost they used to send Facebook an address it cannot open.
- On a computer they open a small window instead of a tab. Facebook's window hung on "Posting" for the owner; whether this cures it is not confirmed yet.

## 2026-12-24: menu on phones

- Below 800 px the header shows a Menu button that opens the pages as a card (`site-burger` and `nav.open` in `src/Site.tsx`, end of `src/site.css`). Wider screens keep the row of links.

## 2026-12-24: contact form

- `/contact` has a form (`src/ContactForm.tsx`). `api/contact.ts` sends it with Resend to hello@theminigiggles.com; Reply goes to the visitor. No copy of the message is kept in the database.
- Each message leaves a notice in the admin app's Notifications. Those notices are also the limit: 3 messages a day per address, 30 a day in total. Resend's free plan allows 100 emails a day for everything.
- Against bots: a hidden field, and Vercel BotID (`botid` package, Basic level, free). It is invisible and needs no keys. If the check itself fails, the message still goes through.
- No new SQL and no new keys. The form only sends on the live site: from localhost the bot check refuses it.

## 2026-12-24: own player, and a new upload popup

- **Video pages always use our own player** (`Player` in `src/Watch.tsx`): it loops, has a big play button and shows nothing of Facebook. The file still comes from Facebook (`/clip/`). Facebook's own player was dropped because its name bar and "More in Video" cannot be removed, it cannot loop, and its autoplay did not start. Plays on the website therefore do not count as Facebook views.
- **Autoplay** starts silently when the browser refuses sound, with a "Tap for sound" button. It is still off until a visitor switches Auto on.
- **Upload a video** (Facebook Videos, Upload from PC) is rebuilt: in the middle of the screen, upright preview, drag and drop, and **Pick a topic**, which writes the topic's hashtag (`tag` in `server/topics.ts`). The Upload Report popup has the topics too.

## 2026-12-24: stories, Contact and Terms

- `/stories` and one page per story, such as `/story/who-left-the-fridge-open`. The texts are in `server/stories.ts`; adding one there puts it on the site and in the sitemap. The owner reads every story before it goes live.
- Each story points to one video with a fitting cover, and that video page links back with "Read the story".
- `/contact` and `/terms` are in `src/Legal.tsx`. Change `termsDate` whenever the terms change.
- Why: AdSense wants original text. Before applying, the privacy policy needs a part about ads.
- The admin app's styles also apply to the public site, so do not use bare `article` or `aside` tags there.

## 2026-12-24: topic pages

- 16 pages such as `/topic/food`, and `/topics` with all of them. Everything about a topic (name, texts, hashtags, title words) is in `server/topics.ts`; adding one there is enough.
- A video belongs to a topic by its hashtags, or by a word in its title. New videos join by themselves.
- `/topic/...` is made by the server (`topicPage` in `server/seo.ts`), like the video pages. `/topics` is a normal page (`server/heads.ts`).
- Links: home page, Videos page, footer, and "More like this" on each video page. All topics are in the sitemap.

## Where things stand

- **Live site:** https://theminigiggles.com (public site on the front page, admin app at `/login`). `www` redirects to it.
- **Vercel project:** `minigiggles`, the only one for this site. It holds all the keys: do not delete it. The older `vitemini012` and `vitemini012-3fn5` projects are gone.
- **Repository:** `shrn946/vitemini012`. The local remote still uses the old name `minigiggles`, which works.
- **Facebook:** the MiniGiggles Page connects, and is the default Page.
- **Everything built so far is pushed to `main`** (last: the phone menu, contact form, own player and upload popup).
- **Domain:** registered at Spaceship on 2026-12-23, runs until 2027-12-23.

### Still to do

1. Google Search Console: verified with a DNS text record and the sitemap submitted on 2026-12-24. Keep that record. Look at **Pages** after a week.
2. Supabase Auth: the Site URL, redirect URLs and sending through Resend (SMTP) were set on 2026-12-24. Register once with a new address to check the whole way.
3. Upload one video as a test. Uploading, scheduling, deleting and comments were tested only with a simulated Facebook.
4. Facebook Videos: press Refresh statistics. If likes and comments stay empty, press Reconnect and approve every permission.
5. For publishing comments and own covers: add `pages_manage_engagement` in the Meta app, then press Allow commenting.
6. For AI comments and ideas: add `GEMINI_API_KEY` in Vercel and redeploy.
7. Emails to hello@theminigiggles.com arrive in Resend, Inboxes. Look in its Spam folder every week. The MX record at Spaceship is needed for this: keep it.

8. Admin account: its email address is not a real mailbox, so test emails and password resets cannot arrive. Change it to a real address.
9. AdSense: apply after 2 to 3 months, when Google shows the pages and people visit regularly. The owner must be 18 or older. First add a part about ads to the privacy policy.

### Next steps for traffic and AdSense

1. A few new stories every week (`server/stories.ts`), up to 20 or 30. The owner reads each one before it goes live.
2. More text on the 50 most viewed videos: the story, the joke in English and what the Urdu lines mean.
3. Character pages, a fuller About page and colouring pages.
4. By the owner: the website link in the Facebook Page's profile and in the first comment of new posts, YouTube Shorts, Pinterest and a WhatsApp Channel.

### Ideas for later

- YouTube trends.
- Competitor search and analysis. This needs Meta approval (Page Public Content Access and business verification).
- One inbox for comments on all videos, a "what works" report, and an AI-made label.

## 2026-12-24: Follow button on video pages

- **Follow us on Facebook** stands right under the video (`Follow` in `src/Watch.tsx`, and in `server/seo.ts`). Google Analytics counts it as `follow_facebook`.

## 2026-12-24: Subscribers page and emails

- **Subscribers** in the admin app lists the addresses from the Subscribe form and sends emails to them through Resend (`server/mail.ts`, `server/letter.ts`, `src/Subscribers.tsx`). It can preview, send a test to yourself, copy, download and delete.
- A new subscriber gets a welcome email at once, with the three newest videos (`welcome` in `server/mail.ts`). At most 50 new addresses in 24 hours get one, so the open form cannot be misused. Its Unsubscribe link deletes the address from the list.
- People who unsubscribed at Resend stay unsubscribed, also when they are still in our list. The same email goes out once a day at most.
- `003_visitors.sql` and `004_signup_notices.sql` were run on 2026-12-24. Likes, the Subscribe form, visitor limits and sign-up notices were tested on the live site.
- A real welcome email arrived in Gmail on 2026-12-24. A newsletter to all subscribers has not been checked yet.

## 2026-12-24: Privacy policy

- `/privacy` (`src/Privacy.tsx`), linked in the footer and in the cookie question. Change the text and its date whenever the site stores or shares something new.
- Visitors write to hello@theminigiggles.com or on the Facebook Page to have their data deleted. Do it in Supabase: Authentication, Users (this also removes their likes), and on the Subscribers page of the admin app.

## 2026-12-24: Google Analytics

- `src/analytics.ts` sends visits to the Google Analytics property minigiggles (`G-5FE97B2M3M`), only from theminigiggles.com, only from the public pages and only after the visitor presses Accept. The answer can be changed with **Cookie settings** in the footer.
- Besides pages, it counts `video_play` and `share`. Advertising features are off.

## 2026-12-24: Titles of the main pages

- Home, Videos, Gallery and About arrive with their own title, description, address and share picture, so WhatsApp and Facebook show them too. The texts are in `server/heads.ts`; the build writes one file per page (`vite.config.ts`).
- The share picture is `public/share.jpg` (1200 x 630). Sign in, Register and the admin app tell Google not to list them.
- A home page title changed in Settings shows on the site and in Google, but WhatsApp and Facebook keep the one in `server/heads.ts`.

## 2026-12-24: Gallery and normal addresses

- **Sound:** on by default, but a card is heard only while the mouse is on it. Cards under **More giggles** play only on hover. The middle card of **Old vibes** still plays by itself, silently (`src/sound.ts`). A video page's own player keeps its own sound.
- **Pictures is now called Gallery**, at `/gallery`. The newest picture is large, and every picture has a full frame with its text inside. The old hover showed the grey button colour of the admin app.
- **Pages have normal addresses**: `/videos`, `/gallery`, `/about`, `/account` and `/register` (rewrites in `vercel.json`). Old links with `#` still work. Each page has its own title for Google, and the public ones are in the sitemap.
- **More giggles** on a video page has no filter buttons. It shows related videos (shared words and tags, `src/related.ts`) in a new random mix each time.
- **Video pages** have share buttons (WhatsApp, Facebook, X, copy link, and the phone's own share list) and a floating **Auto** switch (`src/Watch.tsx`). Switched on, the video of every page starts by itself. It is off at first and remembered in the browser. Browsers allow sound only after a click or tap.
- The steps on the Register page are back in their own layout; the gallery styles had changed them.

## 2026-12-24: Everything on the live site

- **Video SEO, the Claude and Codex buttons and saving to a file are gone.** Titles, descriptions and tags are edited under **Facebook Videos**, Edit: Save to website, or Save to website and Facebook. No push is needed.
- An edited text is kept with the video in the database (`web`) and wins over `server/texts.ts`, which holds the better texts of the first 1,025 videos. Newer videos show their Facebook title, text and tags.
- **New videos and image posts arrive by themselves**, however they were uploaded: within about two minutes while someone has the website or the admin app open, and otherwise on a Vercel schedule (`new-posts` in `vercel.json`) every 15 minutes, which Vercel may start up to 15 minutes late. The free plan allows no shorter interval.
- The old one-line title suggestions (`src/suggestions.json`) are gone, because `server/texts.ts` holds the same titles.

## 2026-12-24: Image posts, and an English-only website

- The website has a **Pictures** page for image posts, apart from the videos. A click opens the picture larger with its text, hashtags, date and a Facebook link. Posts with several pictures show all of them.
- The admin app has an **Image Posts** page. The first visit after going live brings in the old image posts by itself; Get all image posts does it again. New ones come in like new videos.
- Image posts are in the `facebook_posts` table and are the only rows with `images`. Every list of videos leaves those rows out (`server/pictures.ts`).
- Images have no pages of their own for Google and are not in the site map. `/picture/<post number>-<picture>.jpg` keeps working when Facebook's own picture addresses expire.
- Shared links and new cover or profile photos are not counted as image posts.
- The website is in English only: the language menu and the Urdu and Hindi texts were removed. Video titles and descriptions stay as written.

## 2026-12-24: Video SEO page, shorter addresses and the new video page

- **Video SEO** (removed later the same day; local app only, `npm run dev`): edits the website's own title, description and tags of each video. It saves to `server/texts.ts`; commit and push to put the changes live. Facebook posts are never changed from there.
- Write with Claude / Write with Codex fill in the boxes from the Facebook text, using the command line programs on this PC (`server/writer.ts`). Nothing is saved until Save is pressed.
- New Facebook videos appear on the website by themselves with their Facebook text, and in Video SEO under Needs text.
- `server/texts.ts` starts with suggested texts for all 1,025 videos, written from titles and captions without watching the videos.
- One Roman Urdu text per video, not one per site language: three near-identical pages per video could count against the site.
- Video addresses are shorter, like `/video/ice-cream-ka-bill-aaya-135638455`. They come from the Facebook title, so editing a website title does not move the page. Old addresses redirect.
- Video pages have the full site header, and More giggles plays by itself, one card at a time (commit 0cd7f88).

## 2026-12-24: Own domain, one Vercel project and SEO on

- theminigiggles.com opened without videos because it was attached to a Vercel project that had no keys.
- The project that held the keys was then deleted, so the settings were rebuilt on `minigiggles`. The database was not affected. `TOKEN_ENCRYPTION_KEY` was lost and replaced, which is why Facebook had to be connected again.
- `minigiggles` is also linked to a second Supabase database, `supabase-erin-engine`, which this app does not use. `SUPABASE_SERVICE_ROLE_KEY` was replaced by hand with the key for the video database. If that link is ever renewed, check this key first.
- Settings only reach the live site after a redeploy.
- SEO is on: 1,025 video pages, `sitemap.xml` and `robots.txt` were checked on the live site.
- Settings, Google & SEO: the Google page option is no longer locked, and an empty domain box is filled in (commit 92a04a5).

## 2026-12-23: Video page styling and live check (commit 4829707)

- The video pages (`/video/...`) showed a plain font and no logo, because `server/seo.ts` named the site font but never loaded it. They now have the site font, the logo and an All videos button.
- The font files are in `public/fonts` as well as `src/fonts`, because the video pages need addresses that never change. Replace both copies together.
- Checked on the live site: the home and login pages show the current styles, and a video page is hidden from Google (`noindex`) and plays in Facebook's own player. Whether those plays count as Facebook views is not confirmed by Meta.

## 2026-12-23: Upload from PC, scheduling, covers, sound and SEO (commits 4d19ef9, 9b55a29, 07fe8d5)

- **Upload from PC** on Facebook Videos and Upload Report: publish now, or on a date and time from 20 minutes to 29 days ahead. Facebook holds a scheduled video and publishes it itself (`video_state=SCHEDULED`), because Vercel's timer here runs only once a day. A scheduled video can be cancelled until one minute before its time.
- The daily limit (Settings, Upload Settings, 3 by default) counts scheduled videos on the day they go live. Facebook's own limit is 30 in 24 hours.
- **Covers:** the app offers five frames and picks one. Facebook takes it in a separate step that needs `pages_manage_engagement`. If Facebook refuses, the video is still published with Facebook's own cover.
- **Website:** a new video without a cover shows a frame of the video until Facebook supplies one. The playing card has sound; browsers keep it silent until the visitor's first click or tap.
- **Old vibes** shows different videos on every refresh, from the older half of all videos. Recently shown ones come last.
- **Google & SEO** in Settings, off by default: a page for every video, `sitemap.xml`, `robots.txt` and cover addresses that do not expire. It needs an own domain.
- Settings, Google & SEO lists every video page (Website site map). Its links also work while SEO is off; the pages then carry `noindex`.
- Tested with a simulated Facebook only. No video was uploaded, scheduled or cancelled on the real Page.

## 2026-12-23: Admin styling, automatic sync and missing covers

- Admin pages restyled with shadcn/ui parts (badge, tabs, dropdown menu) in `src/components/ui`. The public site's design was not changed.
- The admin app checks for new Facebook videos on opening, on coming back to it and every two minutes while open. The website checks on visits. Facebook is asked at most once every two minutes.
- A video saved before Facebook had made its cover is read again during its first 20 hours. Until then the website shows a smiley.
- Instagram publishing was discussed and declined.

## 2026-12-23: Saved search results, hero cards and website link

- Find Videos: results show in a table, most viewed first. Every search is saved automatically (`video_fingerprints` rows named `find:COUNTRY:WORDS`), and opening a saved one uses no TinyFish requests. Ten more search tags, chosen from the Page's own topics.
- Home page: hero cards are shorter, show a loader, and no longer jump when the videos arrive.
- Dashboard: a View website link at the top opens the live site.
- Local server: keys in `.env.local` win over older ones saved in Windows.

## 2026-12-23: Find Videos, report views and local search

- Upload Report: shows views, filters and sorts by views, and edits the title and tags of uploaded videos.
- `npm run dev` now answers search, status and AI drafts and ideas. Everything that changes Facebook or the connection works on the live site only, because the local app uses the same live database. Local search needs `TINYFISH_API_KEY` in `.env.local`.

- Finds popular public Facebook videos through TinyFish web search, most viewed first, and saves them to Saved Videos.
- Needs `TINYFISH_API_KEY` in Vercel. Each search uses three requests.
- Views come from the search engine, so they can be old or missing. Facebook itself is not read.

## 2026-12-23: Upload Report (commits 4207a43, 6c971f9)

A page that lists the videos in `J:\ai videos` and shows which are already on Facebook. From it a file can be uploaded, uploaded again, or its Facebook post deleted.

**Result:** 2,006 files from Download and Movies, 1,899 different videos: 928 already uploaded, 910 not uploaded, 61 to check. They were compared with 1,020 MiniGiggles videos. The FilmoraGo folder was left out on request.

**How the comparison was made** (on the computer with OpenCV, not in the app)
- Up to 150 small grey pictures from each file were compared with every Facebook cover.
- 97% or more counts as uploaded, 70% to 97% as please check, less as not uploaded.
- Files with the same content or the same pictures share one row.
- 1,892 of the 1,899 videos carry a Google AI marker.
- Results are saved in the `video_fingerprints` table as `report:N`, `pics:N` and `choice:HASH`.

**Limits**
- Only covers are compared, so a clip used later inside a longer video can still be listed as not uploaded.
- The report does not update itself. New files need a new comparison.

**Added later the same day:** a Views column, a views filter, sorting by views, and an Edit title and tags button that opens the same popup as Facebook Videos.

**How uploading works:** the browser sends the file to private Supabase storage, Facebook collects it from there, and the copy is removed once the post is confirmed. The file does not pass through Vercel. The limit is 3 a day, up to 30 in Settings. Upload and Delete work only on the live site.

## 2026-12-23: Saved Videos, Comments and Video Ideas (commit 4207a43)

- **Saved Videos:** links to competitor or trending videos, with numbers typed by hand.
- **Comments:** read, draft with AI, and publish comments and replies on MiniGiggles posts, with a history.
- **Video Ideas:** original ideas from saved videos and the most viewed own videos.
- No official way was found for an app to comment on other Pages, so those comments are copied and pasted by hand.
- No new SQL: saved videos and ideas use `video_categories`, comment history uses `scheduled_posts`.
- The default AI model is now `gemini-3.8-flash`.

## 2026-12-23: titles, tags and statistics (commits 5e75d9d to eb091ef)

- Rewritten titles and tags for 1,019 videos in `src/suggestions.json`, with at most five tags each. They are shown in the edit popup and change nothing on Facebook until saved.
- Statistics are read for Reels, and refused figures are explained.
- Twelve unused tabs were removed on request, including the old local video and publishing pages.
- New Facebook videos reach the website when someone visits, at most every five minutes.
- The video table has numbered pages, newest first.

## 2026-12-23: public site (commits d061629 to 061066e, 34ac3b5)

- Cartoon-style public site with Home, Videos and About, hover previews and a hero slider.
- Visitor accounts with likes, kept separate from the admin login.

## 2026-12-23: theminigiggles missing from the Page dropdown

**Solved:** the Page connects and its videos are shown on the live site. The notes below are from before that.

**Problem:** Settings → Facebook Integration offered only one Page, and not theminigiggles.

**Findings**
- `api/callback.ts` saves every Page returned by `me/accounts`, so the limit is on Facebook's side.
- The Meta account has business portfolios, including "Mini Giggles" with 2 Pages. It is not yet confirmed that theminigiggles is one of them.
- The old Meta app (minigigles) had access to one Page only (Cutelumi) in Graph API Explorer.
- A new Meta app (mini) was created. Login showed "Invalid Scopes" for `pages_read_engagement`, `pages_manage_posts` and `read_insights`.

**Changes (commit 4451970, pushed to `main`)**
- Added `business_management` to the login scopes in `api/manage.ts`.
- Added an "Edit Page access" button in `src/Settings.tsx`.
- Noted `business_management` in `README.md`.
- Kept the earlier removal of `pages_manage_engagement` and `pages_manage_metadata` from the login scopes. The README still lists them.

**Not verified:** the change was not type-checked (dependencies are not installed locally), and the Vercel deployment was not checked.

**Still to do**
1. In the Meta app, add the requested permissions under Use cases → Customize.
2. Confirm Vercel has the new app's `META_APP_ID` and `META_APP_SECRET`.
3. Reconnect, tick the Mini Giggles business and the theminigiggles Page, then Test connection.

**Repository:** `shrn946/minigiggles` has moved to `shrn946/vitemini012`. Live site: https://vitemini012-3fn5.vercel.app

## Editing published posts

"Update Facebook message" replaces the whole post text (title, description, hashtags). It needs `ENABLE_META_WRITES=true`. Meta may refuse to edit posts that this app did not publish.
