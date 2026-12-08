# Twelve Days: system design

Dec 8, 2026 · Mayank

## Summary

Twelve Days moves from a link-only prototype to a real product: **Next.js 16 on Vercel, Supabase (Postgres, Auth, Realtime, Storage), anonymous-first accounts that upgrade to Google sign-in, short card links, and a server that owns every stamp and secret.** Everything a person does still happens on the 3D card and in the 3D scene; the backend is invisible.

The launch target is **Dec 14, 2026** (Day 1, still to be confirmed), six days from this doc. The build plan in the last sections has a hard launch cut line; everything below it can ship during the twelve days as "new" moments.

### Goals

1. Anyone can open the site, write on a card, post it, and get a short link in under 60 seconds, with no sign-in.
2. Cards are stored server-side and open from short links like `/c/x7Kq2Lm` with a rich share preview.
3. A **stamp book** holds every stamp a person has collected, and stamps travel from card to card as gifts.
4. A **mailhouse** keeps every postcard a person has sent and received, across devices once they sign in with Google.
5. Secrets (word triggers and doodles in drawn signatures) are checked on the server, so they can't be read from the source.
6. Every meaningful action emits an analytics event, so Mayank can see cards sent, stamps unlocked, shares and replies.
7. It feels realistic and physical: no forms, no panels, no dashboards in the main experience.

### Non-goals

- No payments, shop, trading between strangers, leaderboards, streaks or expiring stamps (stamp design rules).
- No public feed or profile pages. Cards are private to whoever holds the link.
- No native apps. The site is a PWA-capable web app.
- No real addresses or physical mail.

### How to use this doc

This doc is written to be handed to a coding agent as the full spec. Export it as Markdown, save it in the repo as `docs/system-design.md`, and ask the agent to build it phase by phase (Build plan section), running the acceptance checks at the end of each phase before moving on. Where the doc says **Decision**, treat it as settled; where it says **Default**, it can change without touching anything else; open questions are listed at the end.

The existing prototype lives at [github.com/geraltx06/christmas-advent-2026](https://github.com/geraltx06/christmas-advent-2026) (Vite, React 18, React Three Fiber 8, drei 9, three 0.170). Its look, scene and card-drawing code are kept; only the shell around them changes. Stamp rules come from [Twelve Days: stamp collection design](https://claude.ai/artifact/FG1233utSLZTd1MiVZYXLQ), with the changes noted in the Stamps engine section.

## Product surface

The whole product is one continuous 3D scene with four interactive objects. A camera move takes you between them; there are no pages to navigate in the main experience.

| Object in the scene | What it is | What you do there |
| --- | --- | --- |
| **The postcard** (in your hands) | Art side = the day's painting. Writing side = cream stock with To, message, From/signature, stamp slot, postmark. Polaroid clipped to it. | Tap a line to write. Draw your signature on the From line. Tap the stamp slot to open your stamp sheet. Lift the polaroid to caption it. Drag to turn the card. |
| **The candy-cane mailbox** | Red mailbox on a candy-cane pole with a bow (already built). | Tap to post: the card flies in, the flag goes up, the link appears. Its flag also rises when someone opens or replies to your card. |
| **The stamp book** | A worn cloth album on a tree stump beside the tree. | Tap to open. Pages turn like paper. Collected stamps sit in hinged mounts; locked ones show a faint outline, a date or a riddle. |
| **The mailhouse** | The small cottage in the scene, rebuilt as a village post office with a lit window. | Tap to go inside. A pigeonhole wall holds **Received** cards; a ledger and a spike of carbon copies hold **Sent** cards with their status. |

One small piece of 2D UI is allowed: the share sheet after posting (link, copy, native share), the sign-in step, and a quiet settings/privacy link. Everything else is diegetic.

### Key journeys

1. **First-time sender.** Opens the site. Card drops into their hands, writing side up. Writes a note, signs it, leaves the default stamp (today's day stamp). Taps the mailbox. Gets `/c/x7Kq2Lm` and a native share sheet. Behind the scenes, an anonymous account was created on first load, the card was saved, and the stamps they earned went into their book.
2. **Receiver.** Taps a link in WhatsApp or iMessage, having seen a preview image with the day's art and "A postcard from Priya". The card rises out of the mailbox, art side first, then turns over. The stamps on it are copied into their book with a little "gift from Priya" moment. The card lands in their mailhouse. They tap **Send one back**.
3. **Reply.** The reply card is pre-addressed (To and From swapped) and linked to the original. When posted, it also appears directly in the original sender's mailhouse, and their mailbox flag goes up in real time if they have the site open.
4. **Collector.** Comes back each day. The new day's stamp is waiting in the book. They find a secret by writing "let it snow" or drawing a star in their signature; the stamp is revealed after posting.
5. **Upgrade to Google.** At a natural moment (after the second card sent, or when the mailhouse has something worth keeping) the mailhouse shows a brass "Claim your PO box" plate. Tapping it signs in with Google. Their stamps and mail stay exactly where they are and now sync to any device.
6. **Second device.** Signs in with Google on a phone. Their book and mailhouse appear. If that phone had its own anonymous history, it's merged in.

### Accessibility

The scene is not a screen-reader experience, so every interactive object has a DOM twin: an off-screen but focusable button layer ("Write the message", "Open stamp book", "Post the card"), and the stamp book and mailhouse each have an accessible list view behind a "View as list" link. All card text is typed into a real hidden textarea (as the prototype already does), so keyboard, IME, dictation and autofill-free typing all work. Respect `prefers-reduced-motion` by replacing flights and page turns with fades.

## Architecture and stack

**Decision:** one Next.js app on Vercel talks to one Supabase project. The browser reads its own data directly from Supabase under row-level security, but **every write goes through the app's API routes**, because sending a card, awarding stamps, checking secrets, rate limiting and moderation must happen on the server.

```text
Browser (R3F scene, canvas card faces, IndexedDB drafts, service worker)
  |-- direct reads under RLS, realtime, sign-in ------------------> Supabase
  |-- writes --> Vercel / Next.js 16                                 (Auth: anon + Google,
                   - scene pages, /c/[id]                             Postgres + RLS,
                   - API routes /api/v1 -- service key ------------>  Realtime, Storage: art)
                   - OG share images
                   |-- server calls --> Upstash rate limits, OpenAI moderation,
                                        PostHog analytics, Sentry errors
```

The two highlighted boxes carry the core rule: the API routes are the only writers, and Postgres functions do each write in one transaction.

### Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Web framework | **Next.js 16** (App Router, TypeScript, Turbopack) on Vercel | Server-rendered `/c/[id]` pages for share previews, built-in OG image generation, API route handlers and middleware in one deploy. Vite can't do per-card meta tags without a separate server. |
| 3D | **React 19 + @react-three/fiber 9 + drei 10 + @react-three/postprocessing 3**, three r17x | R3F 9 is the React 19 line. The scene is a client-only component loaded with `dynamic(..., { ssr: false })`. |
| Client state | `zustand` for app state; the existing mutable `ctrl` object stays for per-frame animation; TanStack Query for server data | Keeps React re-renders out of the render loop. |
| Database | **Supabase Postgres** with RLS, migrations in `supabase/migrations` | Relational data (cards, deliveries, stamps) with real constraints and transactions. |
| Auth | **Supabase Auth**: anonymous sign-ins + Google OAuth via identity linking | Anonymous-first means zero friction; linking keeps the same user id after upgrade. |
| Realtime | Supabase Realtime (Postgres changes on `deliveries` and `cards` for the current user) | Mailbox flag goes up when your card is opened or answered. |
| File storage | Supabase Storage bucket `art` (public, immutable) for day art and stamp art; Vercel's CDN caches it | Lets Mayank upload a new painting each day without a redeploy. |
| Rate limiting | **Upstash Redis** + `@upstash/ratelimit` | Sliding-window limits per user and per IP at the edge of every write route. |
| Bot protection | **Cloudflare Turnstile** on anonymous sign-in (Supabase supports it natively) | Stops scripts from minting unlimited accounts. |
| Moderation | `omni-moderation-latest` (OpenAI Moderation API, free, text and images), behind a `moderate()` interface | One call covers the message, names, polaroid text and the rendered signature image. |
| Analytics | **PostHog** (client SDK through a first-party `/ingest` proxy, plus server-side capture) | Funnels, retention and event counts with no custom dashboards to build. |
| Errors | Sentry (Next.js SDK) | Client WebGL errors and server exceptions in one place. |
| Email (Phase 5) | Resend + React Email | Optional "someone replied" notes for signed-in users. |
| Validation | `zod` schemas shared by client and server | One definition of a valid card. |
| Tests | Vitest, Playwright, pgTAP via `supabase test db` | Unit, end-to-end and database policy tests. |

Versions: pin exact versions in `package.json` at the start of Phase 0 (latest stable Next.js 16.x, `@react-three/fiber` 9.x, not the 10 beta). Follow the [R3F v9 migration guide](https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide) when porting the prototype.

**Region (Default):** Supabase in `ap-south-1` (Mumbai) and Vercel functions pinned to `bom1`, so database round trips stay under 5 ms. Static assets and OG images are served from Vercel's global CDN.

### Why not the alternatives

- **Keep Vite + standalone functions.** Possible, but share previews need HTML rewriting per card, and there would be two deploy targets. Next.js removes that seam.
- **Cloudflare Worker + D1** (from the stamp doc). Great for a tiny counter API, but this is now a product with auth, relational data, realtime and an admin view. Supabase gives all of those with less code.
- **Firebase.** Fine auth, but Firestore makes the mailhouse queries, serial counters and transactional stamp awards harder than Postgres does.

### Request flow

The browser loads the static app shell and art from the CDN. On first load it calls `supabase.auth.signInAnonymously()` (with a Turnstile token) and gets a session cookie. Reads of its own stamp book and mailhouse go straight to Supabase through RLS. Writes (`POST /api/v1/cards`, `POST /api/v1/cards/:id/open`, and so on) go to Next.js route handlers, which check the session, rate-limit, validate, moderate, then call a single Postgres function that does the whole write in one transaction. Analytics events go to PostHog from both sides.

## Identity and auth

**Decision:** every visitor gets a real Supabase user on first load (anonymous sign-in). Google sign-in is an upgrade of that same user, not a new one, so nothing has to be copied in the normal case. Email/password and magic links are not offered.

### Setup

- Supabase Auth: enable **Anonymous sign-ins**, **Google** provider, **Manual identity linking**, and **CAPTCHA protection** with Turnstile.
- Google Cloud: OAuth client (Web), authorised redirect `https://<project>.supabase.co/auth/v1/callback`; consent screen with only `openid email profile` scopes.
- Use `@supabase/ssr` so the session lives in HTTP-only cookies readable by route handlers, server components and middleware. Middleware refreshes the session on each request.
- JWT claim `is_anonymous` distinguishes the two kinds of user in RLS and in the API.

### Flow 1: first visit (anonymous)

1. App shell loads; Turnstile runs invisibly and returns a token.
2. Client calls `signInAnonymously({ options: { captchaToken } })`.
3. Client calls `POST /api/v1/me` with `{ tz: Intl.DateTimeFormat().resolvedOptions().timeZone, locale }`. The server upserts the `profiles` row and grants any day stamps already unlocked.
4. If anonymous sign-in fails (blocked, offline), the app still works for composing; posting retries sign-in first.

### Flow 2: upgrade to Google (the normal case)

1. User taps "Claim your PO box" (mailhouse) or "Keep your stamps on every device" (stamp book).
2. Client calls `POST /api/v1/account/merge-ticket` and stores the returned ticket in `sessionStorage`. (Needed only for flow 3, but always issued so the redirect logic is one path.)
3. Client calls `supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: '/auth/callback?next=<current scene>' } })`.
4. Google redirects back; `/auth/callback` exchanges the code, then the client calls `refreshSession()` so the JWT shows `is_anonymous: false`.
5. Client calls `POST /api/v1/me` again; server copies the Google given name into `profiles.google_name` (private; never shown to others) and sets `upgraded_at`.
6. Same user id, so cards, deliveries and stamps need no changes. PostHog `identify()` is called with the same id.

### Flow 3: Google account already exists (second device, or signed in before)

`linkIdentity` fails with an "identity already exists" error when that Google account belongs to another user. Then:

1. Client calls `signInWithOAuth({ provider: 'google' })`, which signs into the existing permanent user.
2. On return, the client sends `POST /api/v1/account/merge` with the ticket from step 2 of flow 2.
3. The server verifies the ticket (HMAC-signed with `MERGE_TICKET_SECRET`, holds the anonymous user id, expires after 15 minutes, single use) and runs `merge_users(from_anon, into_permanent)` in one transaction:
   - `cards.sender_id` and `deliveries.recipient_id` move to the permanent user (on conflict, keep the earliest `first_opened_at`).
   - `user_stamps` is unioned; on conflict keep the earliest `acquired_at` and its source.
   - Counters in `profiles` are recomputed from the tables, not added.
   - The anonymous auth user is deleted with the admin API.
4. PostHog `alias` links the anonymous id to the permanent one. Event `account_merged`.
5. If the ticket is missing or expired, the user is simply signed in to their permanent account; the anonymous data stays orphaned and is cleaned up by the 30-day job.

### Sign-out and devices

- Signing out of a Google account immediately starts a fresh anonymous session, so the scene never breaks.
- An anonymous user who clears browser storage loses their session. Their day stamps come back on the next visit (they're date-based); sent cards still work by link. The stamp book and mailhouse gently suggest Google sign-in after 2 cards to prevent this.

### Edge cases

- **In-app browsers** (Instagram, X, LinkedIn webviews): Google blocks OAuth in embedded webviews. Detect them by user agent and replace the sign-in plate with "Open in your browser to sign in"; anonymous use is unaffected.
- **Third-party cookie and storage limits** (Safari ITP): the session is a first-party cookie on our own domain, so it's fine. Don't put the app in an iframe.
- **Admin access:** `ADMIN_EMAILS` env allowlist, checked server-side against the Google email on the user. No admin role in the database that a client could set.

## Data model

**Decision:** eight tables in `public`, two server-only tables in a `private` schema that the API never exposes. A card is immutable once posted (only its status can change), which makes caching, OG images and serials simple.

| Table | One row per | Who can read it (RLS) | Who writes it |
| --- | --- | --- | --- |
| `profiles` | user | the user themselves | API only |
| `days` | advent day (12 rows) | everyone | migrations / admin |
| `stamps` | stamp in the catalog | everyone, but secret stamps only via the masked view | migrations / admin |
| `cards` | posted postcard | its sender and anyone with a delivery row | API only |
| `card_stamps` | stamp placed on a card (max 3) | same as its card | API only |
| `deliveries` | (card, person who opened it) | the recipient, and the card's sender | API only |
| `user_stamps` | stamp a user owns | the user themselves | API only |
| `reports` | abuse report | nobody (admin via service role) | API only |
| `private.secret_triggers` | word or doodle trigger | nobody | migrations / admin |
| `private.counters` | serial counter per stamp, world total | nobody | Postgres functions |

No client role has INSERT, UPDATE or DELETE on any table. All writes run through `security definer` Postgres functions called by the API with the service-role (secret) key, after the API has authenticated the user.

### Schema

```sql
create extension if not exists citext;

create type stamp_family as enum ('day','kind','word','doodle','world');
create type stamp_source as enum ('day','act','secret','gift','world','admin');
create type card_status  as enum ('live','held','removed','recalled');

create table profiles (
  id            uuid primary key references auth.users on delete cascade,
  display_name  text check (char_length(display_name) <= 24),  -- last From name used
  google_name   text,                     -- private, never returned to other users
  tz            text not null default 'UTC',  -- IANA zone, validated server-side
  locale        text,
  cards_sent    int  not null default 0,
  cards_opened  int  not null default 0,
  upgraded_at   timestamptz,
  banned_at     timestamptz,
  created_at    timestamptz not null default now()
);

create table days (
  n          smallint primary key check (n between 1 and 12),
  line       text not null,             -- 'A partridge in a pear tree'
  unlock_on  date not null,             -- local calendar date, e.g. 2026-12-14
  art_path   text,                      -- storage path; null = painted placeholder
  tone       text not null
);

create table stamps (
  id          text primary key,         -- 'd01', 'k-penpal', 'w-thanks', 'x-star', 'g-10k'
  family      stamp_family not null,
  name        text not null,
  art_path    text,
  riddle      text,                     -- shown while locked (secrets) or how-to (kind acts)
  day_n       smallint references days,
  sort        int not null,
  released_at timestamptz not null default now(),  -- future = hidden until then
  is_secret   boolean not null default false
);

create table cards (
  id             text primary key check (id ~ '^[1-9A-HJ-NP-Za-km-z]{7}$'), -- base58, 7 chars
  sender_id      uuid not null references profiles on delete cascade,
  client_nonce   uuid not null,          -- idempotency key from the client
  parent_id      text references cards on delete set null,  -- the card this replies to
  chain_depth    smallint not null default 0,
  day_n          smallint not null references days,
  to_name        text not null default '' check (char_length(to_name)   <= 24),
  from_name      text not null            check (char_length(from_name) between 1 and 24),
  message        text not null            check (char_length(message)   between 1 and 220),
  polaroid_kind  text not null default 'movie' check (polaroid_kind in ('movie','song')),
  polaroid_title text not null default '' check (char_length(polaroid_title) <= 40),
  polaroid_by    text not null default '' check (char_length(polaroid_by) <= 30),
  polaroid_note  text not null default '' check (char_length(polaroid_note) <= 40),
  signature      jsonb,                   -- encoded strokes, see Stamps engine
  sender_tz      text not null,
  postmark       jsonb not null,          -- {city, date, ink, firstDay, accident}
  status         card_status not null default 'live',
  moderation     jsonb,                   -- raw scores, flagged categories
  posted_at      timestamptz not null default now(),
  unique (sender_id, client_nonce)
);
create index on cards (sender_id, posted_at desc);
create index on cards (parent_id);

create table card_stamps (
  card_id   text references cards on delete cascade,
  position  smallint check (position between 0 and 2),
  stamp_id  text not null references stamps,
  serial    int not null,                 -- 'No. 1,204' for this stamp
  primary key (card_id, position)
);

create table deliveries (
  card_id          text references cards on delete cascade,
  recipient_id     uuid references profiles on delete cascade,
  via              text not null check (via in ('link','reply')),  -- reply = auto-delivered to parent's sender
  first_opened_at  timestamptz,           -- null until they actually open it
  last_opened_at   timestamptz,
  archived_at      timestamptz,
  primary key (card_id, recipient_id)
);
create index on deliveries (recipient_id, coalesce(first_opened_at, 'infinity'::timestamptz) desc);

create table user_stamps (
  user_id          uuid references profiles on delete cascade,
  stamp_id         text references stamps,
  source           stamp_source not null,
  source_card_id   text references cards on delete set null,
  gifted_by_name   text,                  -- the From name on the card, frozen at gift time
  arrived_early    boolean not null default false,
  acquired_at      timestamptz not null default now(),
  seen_at          timestamptz,           -- null = show the 'new' sparkle in the book
  primary key (user_id, stamp_id)
);

create table reports (
  id           bigint generated always as identity primary key,
  card_id      text not null references cards on delete cascade,
  reporter_id  uuid not null references profiles on delete cascade,
  reason       text not null check (reason in ('harassment','sexual','hate','spam','other')),
  note         text check (char_length(note) <= 280),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  unique (card_id, reporter_id)
);

create schema private;
create table private.secret_triggers (
  id        bigint generated always as identity primary key,
  stamp_id  text not null references public.stamps,
  kind      text not null check (kind in ('word','doodle')),
  phrase    text,          -- normalised phrase, word triggers only
  shape     text,          -- 'star', 'heart', ... doodle triggers only
  threshold real           -- $P distance limit for doodles
);
create table private.doodle_templates (
  id      bigint generated always as identity primary key,
  shape   text not null,
  points  jsonb not null    -- normalised $P point cloud
);
create table private.counters (
  key    text primary key,  -- 'serial:d03', 'world:cards'
  value  bigint not null default 0
);
```

### RLS policies (summary)

```sql
alter table profiles    enable row level security;  -- same for every public table

create policy own_profile   on profiles    for select using (id = auth.uid());
create policy own_stamps    on user_stamps for select using (user_id = auth.uid());
create policy my_deliveries on deliveries  for select
  using (recipient_id = auth.uid()
         or public.is_card_sender(card_id));  -- security definer helper: a plain subquery here
                                              -- would make cards and deliveries policies recurse
create policy my_cards      on cards       for select
  using (sender_id = auth.uid()
         or exists (select 1 from deliveries d where d.card_id = id and d.recipient_id = auth.uid()));
create policy card_stamps_follow on card_stamps for select
  using (exists (select 1 from cards c where c.id = card_id));  -- inherits cards RLS
create policy days_public   on days        for select using (true);
create policy stamps_public on stamps      for select using (not is_secret and released_at <= now());
-- secrets: exposed through the view below, which masks name/art unless owned

revoke all on schema private from anon, authenticated;
```

`stamp_catalog` is a `security invoker` view (or an RPC) returning every released stamp with `owned`, and with `name` and `art_path` set to null for secret stamps the caller doesn't own, so the book can draw a "?" and the riddle without leaking the art.

The `cards` view returned to RLS readers excludes `moderation` and `client_nonce` (use a column-limited view `my_cards_v` and grant select on that, not on the base table).

### Postgres functions (all `security definer`, `set search_path = ''`)

- `post_card(sender uuid, payload jsonb, earned text[]) returns jsonb`: inserts the card, places stamps (checks ownership), bumps `private.counters` for serials and `world:cards`, auto-delivers to the parent's sender if it's a reply, inserts earned `user_stamps`, increments `profiles.cards_sent`. One transaction; returns the card and newly earned stamps. Idempotent on `(sender_id, client_nonce)`.
- `open_card(card_id text, viewer uuid, viewer_tz text) returns jsonb`: upserts the delivery, sets `first_opened_at` once, gifts every stamp on the card that the viewer doesn't own (`source = 'gift'`), awards kind-act stamps, returns what was new. No-op for the sender opening their own card.
- `grant_day_stamps(user uuid, now timestamptz)`: inserts every day stamp unlocked for that user's time zone.
- `merge_users(from_id uuid, into_id uuid)`: as described in Identity and auth.

### Storage

Bucket `art` (public read, admin write): `days/day-01.jpg` (1024×1536, portrait 2:3), `stamps/d01.png` (600×750, 4:5), `paper/paper-fibre.jpg`. Files are versioned by name (`day-01.v2.jpg`) so they can be cached forever. Signatures are not images; they're stroke data inside `cards.signature`.

### Retention jobs (Supabase cron, `pg_cron`)

- Daily: delete anonymous users older than 30 days who have sent no card and have no deliveries.
- Daily: purge `moderation` raw scores older than 90 days on live cards.
- Hourly: refresh a materialised `world_stats` view (cards posted, distinct postmark cities).

## API

**Decision:** a small versioned JSON API under `/api/v1`, implemented as Next.js route handlers. Every handler follows the same pipeline: `auth → rate limit → zod validate → (moderate) → one Postgres function → analytics capture → response`. Reads of your own book and mailhouse can also go straight to Supabase via RLS; the API versions exist so the client has one consistent place to call.

### Endpoints

| Method and path | Auth | Purpose | Rate limit |
| --- | --- | --- | --- |
| `POST /api/v1/me` | any user | Upsert profile (`tz`, `locale`), grant unlocked day stamps. Called on every app start. | 30/min per user |
| `GET /api/v1/me` | any user | Profile, counts, `isAnonymous`, unseen stamp count, unread mail count. | 60/min |
| `GET /api/v1/stamps` | any user | Masked catalog with `owned`, `source`, `giftedBy`, `unlocksAt` for each stamp. | 60/min |
| `POST /api/v1/stamps/seen` | any user | Mark stamps as seen (clears the sparkle). | 30/min |
| `POST /api/v1/cards` | any user | Post a card. Returns id, URL, postmark, serials, newly earned stamps. | 10/hour and 40/day per user; 60/hour per IP |
| `GET /api/v1/cards/:id` | public | Read a card for display (sanitised, no moderation data). | 120/min per IP |
| `POST /api/v1/cards/:id/open` | any user | Record that you opened it; gifts stamps; returns what you got. | 60/min per user |
| `DELETE /api/v1/cards/:id` | sender | Recall a card. The link then shows "This postcard was taken back." | 20/hour |
| `POST /api/v1/cards/:id/report` | any user | Report a card. | 10/hour |
| `GET /api/v1/mailhouse?box=received\|sent&cursor=` | any user | Paginated mail, 24 per page, newest first. | 60/min |
| `PATCH /api/v1/mailhouse/:cardId` | recipient | `{ archived: boolean }` | 60/min |
| `POST /api/v1/account/merge-ticket` | anonymous user | Signed ticket for a possible merge. | 10/hour |
| `POST /api/v1/account/merge` | Google user | Merge an anonymous user into this one. | 10/hour |
| `GET /api/v1/account/export` | any user | JSON download of everything stored about you. | 5/day |
| `DELETE /api/v1/account` | any user | Delete account, recall all sent cards. | 3/day |
| `GET /api/v1/world` | public | Cards posted worldwide, cities, world-stamp reached. Cached 60 s at the CDN. | CDN |
| `GET/POST /api/v1/admin/*` | admin allowlist | Moderation queue, card status, ban/unban, stamp release. | none |

Pages that are also routes: `/` (scene), `/c/[id]` (scene opened on that card, server-rendered meta), `/c/[id]/opengraph-image` (share image), `/auth/callback`, `/privacy`, `/admin` (allowlist only).

### Post a card

```ts
// POST /api/v1/cards  (zod: PostCardInput)
{
  clientNonce: "5f0e...uuid",          // generated when the card is first drafted
  day: 3,
  to: "Mum", from: "Priya",
  message: "Saving you a seat by the fire.",
  polaroid: { kind: "song", title: "Fairytale of New York", by: "The Pogues", note: "our song" },
  signature: { v: 1, w: 256, h: 96, strokes: ["base64url...", "..."] } | null,
  stamps: ["d03", "w-thanks"],          // 1 to 3 ids, must be owned or earned by this card
  parentId: "x7Kq2Lm" | null,          // set when replying
  tz: "Asia/Kolkata"
}

// 201 Created
{
  card: { id: "Hq9fT2a", url: "https://<domain>/c/Hq9fT2a", status: "live",
          postmark: { city: "KOLKATA", date: "2026-12-16", ink: "violet", firstDay: true, accident: null },
          stamps: [{ id: "d03", serial: 1204 }, { id: "w-thanks", serial: 87 }], chainDepth: 1 },
  earned: [ { stampId: "w-thanks", source: "secret", reveal: { kind: "word" } },
            { stampId: "k-firstpost", source: "act" } ]
}
```

The server evaluates secrets first, checks that every placed stamp is already owned, then auto-places newly found secrets into free slots (returned in `card.stamps`). Re-posting with the same `clientNonce` returns the original `201` body (idempotent), so retries after a network drop never create duplicates.

### Open a card

```ts
// POST /api/v1/cards/Hq9fT2a/open   body: { tz: "Europe/London" }
// 200
{
  firstOpen: true,
  gifts:  [{ stampId: "w-thanks", fromName: "Priya", arrivedEarly: false }],
  earned: [{ stampId: "k-penpal", source: "act" }, { stampId: "k-farwide", source: "act" }],
  secretTag: true      // the card carries a secret stamp this viewer hadn't found themselves
}
```

`GET /api/v1/cards/:id` and `open` are separate on purpose: link preview bots and prefetchers call GET (and the page) but never POST, so they don't create deliveries or count as opens. The client calls `open` only after the card has actually been shown in the scene.

### Errors

Every error is `{ "error": { "code": "...", "message": "human text for logs", "retryAfter"?: seconds } }`. The client maps codes to in-world copy (a note on the card, never an alert box).

| HTTP | `code` | Client behaviour |
| --- | --- | --- |
| 400 | `validation_failed` (+ `fields`) | Highlight the line on the card. |
| 401 | `unauthenticated` | Silently re-run anonymous sign-in, retry once. |
| 403 | `stamp_not_owned`, `day_locked`, `banned` | Explain on the card ("That stamp isn't in your book yet"). |
| 404 | `card_not_found` | "This postcard got lost in the post." |
| 410 | `card_recalled`, `card_removed` | "The sender took this one back." / "This postcard was removed." |
| 409 | `merge_conflict`, `ticket_expired` | Sign in without merging; mention it once. |
| 422 | `content_rejected` | Card stays in hand: "Let's keep it kind. Try rewording." |
| 429 | `rate_limited` | "The post office is busy, try again in a minute." |
| 503 | `moderation_unavailable` | Post anyway with `status = 'held'` pending a re-check (see Security). |

### Conventions

- JSON bodies under 32 KB (`signature` is the biggest field, capped at 8 KB encoded).
- Server time is the only clock that matters; the client's clock is never trusted for unlocks.
- All handlers run on the Node.js runtime (Supabase service client, crypto), region `bom1`. OG image routes run on the Edge runtime.
- Handlers live in `app/api/v1/**/route.ts` and are thin: parse, call a function in `src/server/*`, map errors. Business logic is testable without HTTP.

## Stamps engine and signatures

The stamp rules are those of the stamp design doc: 17 stamps at launch and 28 in the full set, everything earned by a warm act, no randomness that matters, nothing expires, and stamps spread by being given. **What changes with a backend:** the stamp book lives in Postgres instead of `localStorage`, secrets are checked on the server so triggers never ship to the browser, serial numbers are real counts, and the world stamp becomes possible.

### Stamp ids and registry

Ids are stable and never reused: `d01`–`d12` (day), `k-*` (kind act), `w-*` (word secret), `x-*` (doodle secret), `g-*` (world). The `stamps` table is the registry; seed it from `supabase/seed/stamps.sql`. Art is a 600×750 PNG with no border; perforations, the "Day 3" denomination, postmark and cancel lines are drawn by code on top.

### When stamps are awarded

| Source | Checked in | Rule |
| --- | --- | --- |
| Day | `POST /me`, `GET /stamps`, `POST /cards` | Day N is owned once the server time passes its unlock instant for the user's time zone (next section). Late arrivals get every earlier day at once. |
| Kind act | `post_card`, `open_card` | First Post (first card posted), Pen Pal (first card opened from someone else), Far and Wide (opened a card whose sender time zone differs by ≥ 3 h), Chain Letter (replied to a reply), Night Owl (posted 23:00–01:00 in your zone), Twelfth Night (owns d01–d12, from Jan 5). |
| Word secret | `POST /cards` before `post_card` | Any trigger phrase found in message, To, From or polaroid text. |
| Doodle secret | `POST /cards` | A recognised shape in the drawn signature. |
| Gift | `open_card` | Every stamp on a card you open is copied to you, labelled with the sender's From name. Copies, never moves. |
| World | Hourly job | When `world:cards` passes the target (Default 10,000), every user gets `g-10k`, including future users. |

The award code lives in `src/server/stamps/award.ts` as pure functions (`evaluateKindActs(ctx)`, `findWordSecrets(text, triggers)`, `findDoodles(signature, templates)`) that return stamp ids; Postgres functions only persist them. That keeps the rules unit-testable.

### Placing stamps on a card

- The stamp slot defaults to today's day stamp, so a first-time sender never has to choose.
- Tapping the slot lifts a stamp sheet (a 3D sheet of perforated stamps) with everything in your book; any owned stamp can go on any card on any day.
- **Decision:** up to **3 stamps per card**. The first sits in the slot, extras overlap at a slight angle. Launch can ship with 1 slot active if time is short; the schema and API already allow 3.
- **Decision:** a secret found by this card is stuck on this card automatically when there is a free slot ("the post office added it for you"), so the receiver gets a copy and secrets spread. After tapping the mailbox, the API call runs while the card hovers at the slot, the matched words or strokes glow gold, the new stamp drops onto the card, then the card flies in. If all 3 slots are taken, the stamp only goes into the sender's book.

### Postmarks and serials

Computed once in `POST /cards` and stored in `cards.postmark` (immutable):

- `city`: from the sender's IANA zone (`Asia/Kolkata` → `KOLKATA`), using a lookup table for nicer names; no geolocation.
- `date`: local posting date in the sender's zone.
- `ink`: fixed per city (hash of the city → black, red, violet, blue).
- `firstDay`: the day stamp was posted on its own unlock date.
- `accident`: about 1 card in 20, chosen by a hash of `card.id`, picks misregistration, a double cancel, or (1 in 200) an upside-down stamp. Cosmetic only, never collectible.
- `serial` per placed stamp: `update private.counters set value = value + 1 where key = 'serial:'||stamp_id returning value`, inside `post_card`.
- Chain number: `chain_depth` (parent's depth + 1).

### Word secrets

1. Normalise: NFKD, strip diacritics, lowercase, punctuation to spaces, collapse spaces. Non-Latin scripts stay intact.
2. Build every run of 1 to 4 consecutive words, plus a no-space version of each run (so "ho-ho-ho" and "hohoho" match).
3. Look each run up in a `Set` built from `private.secret_triggers where kind = 'word'` (cached in memory for 5 minutes).

Because matching happens on the server, triggers are stored as plain normalised phrases; the salted-hash scheme from the stamp doc is no longer needed. Triggers can be added through the admin page without a deploy.

### Drawn signatures

The From line becomes a signing strip. Tapping it zooms the camera onto the card; the user draws with finger, pen or mouse; a small "type instead" tab keeps the typed From name (which is still required, for the envelope and the share preview).

- Capture with Pointer Events on an off-screen 2D canvas (512×192, matching the strip), mapped from the 3D hit point's UV. Use `getCoalescedEvents()` for smooth lines and pressure where available.
- Render ink with the existing `INK` colour into the writing-side canvas texture, with a slight width taper by speed so it looks like a fountain pen.
- Undo last stroke, clear, max 64 strokes and 4,000 points.
- **Encoding (v1):** simplify each stroke with Ramer–Douglas–Peucker (ε = 0.8 px), quantise to a 256×96 grid, store the first point absolute and the rest as signed byte deltas, base64url per stroke. Typical size 300–800 bytes. Stored as `cards.signature` JSON `{ v, w, h, strokes[] }`.
- Server validation: decode, check limits, reject if the bounding box is empty or the ink is all in one pixel.

### Doodle secrets

- Use the **$P point-cloud recognizer** (about 200 lines of TypeScript in `src/server/stamps/dollarp.ts`). Templates live in `private.doodle_templates`, never in the client bundle.
- Segment the signature into groups of strokes that touch or lie within 12 grid units of each other; test each group and the whole signature.
- Accept a match only if the $P distance is under the shape's `threshold` **and** the shape's rule check passes (star: 5 sharp corners and a self-crossing; heart: one top dip, one bottom point, rough symmetry; spiral: ≥ 1.5 turns and open; candy cane: straight run ending in a \~180° hook).
- A hidden `/admin/trainer` page records template drawings and saves them through the admin API. Aim for 8–10 samples per shape from at least 3 people.
- False-positive gate: a fixture set of at least 50 ordinary signatures must trigger nothing (Testing section).
- On a match, the response includes `reveal: { kind: "doodle", strokeIdx: [...] }` so the client can glow those strokes in gold before the stamp drops in.

### Stamp book (in the scene)

- A cloth-bound album on a stump. Tap: the camera moves in, the cover opens. Pages hold 6 stamps (2×3 mounts). Order: day stamps by day, then kind acts, secrets, world.
- Owned: the stamp in a glassine mount, with a hand-lettered caption ("Gift from Priya, 16 Dec", "Found it yourself", "Arrived early from Tokyo"). Tap to lift it out and see serial, postmark and "Drawn by Mayank, released 14 Dec".
- Locked day stamp: pencil outline and its date. Locked kind act: pencil note on how to earn it. Locked secret: "?" and its riddle.
- New stamps (`seen_at is null`) sparkle; opening the page marks them seen.
- "Share my album": server renders a 1200×630 PNG of the current spread (`/api/v1/album/og?u=<user id>&sig=...`, signed so it can't be enumerated). Phase 5.

## Day unlocks and time zones

**Decision:** Day N opens at **local midnight on its `unlock_on` date in the user's own time zone**, judged by the server's clock. Default dates are Dec 14 (Day 1) to Dec 25 (Day 12), stored in the `days` table so they can change without a deploy.

### Rules

- `unlockInstant(day, tz)` = `unlock_on` at 00:00 in `tz`, converted to UTC (use `@date-fns/tz`; handles DST). A day is open when `now() >= unlockInstant`.
- The user's `tz` is sent by the client on every app start (`Intl.DateTimeFormat().resolvedOptions().timeZone`), validated against the IANA list (`Intl.supportedValuesOf('timeZone')` on the server), and stored on `profiles`. Unknown or missing zones fall back to `UTC`.
- The earliest any day can open anywhere is midnight at UTC+14 (Kiribati), 10:00 UTC the day before. A user could set their device to Kiribati to get a day up to a day early. That's accepted: there's nothing to win.
- The client's clock is never trusted. The client computes an offset from the server's `Date` response header and uses it only for countdown display.
- Posting checks that the card's `day` is open for the sender (`day_locked` otherwise). The stamp sheet only offers open days.
- Late arrivals get every day stamp up to today in one go, with a single "You have 7 stamps waiting" moment in the book rather than seven separate ones.

### Cards across time zones

- A receiver can always open and read a card, even if its day is still locked for them (a card from Tokyo can arrive "tomorrow" in London). The card shows in full.
- Stamps gifted from such a card are flagged `arrived_early = true` and captioned "Arrived early from Tokyo" in the book.
- Far and Wide compares the sender's stored `sender_tz` offset at posting time with the receiver's current offset.

### Day art and spoilers

- `days.art_path` stays null until Mayank publishes that day's painting from the admin page. Until then, the day uses the painted placeholder from `drawPlaceholderArt`.
- Storage file names carry a random suffix (`day-04.k3j9.jpg`) so future art can't be guessed from the URL pattern.
- `GET /api/v1/stamps` returns `unlocksAt` (ISO UTC) for locked days, and the art only for open ones.

### Before and after the twelve days

- **Before Day 1:** the scene loads, the card can be written on with a "Preview" stamp, but the mailbox slot shows "Opens 14 Dec" and posting returns `day_locked`. Emails in `ADMIN_EMAILS` can post for testing.
- **After Day 12:** everything stays open, including posting with any day. Twelfth Night unlocks on Jan 5. Leave the site up at least until Jan 31.
- **Testing overrides:** on non-production deploys, `PREVIEW_ALL=true` opens every day, and a `?now=2026-12-20T09:00:00Z` query parameter (ignored in production) sets the server's clock for that request. The unlock functions take `now` as a parameter so tests never mock the system clock.

## Sharing, links and share previews

**Decision:** a card's address is `https://<domain>/c/<id>`, where `id` is 7 random base58 characters (no `0 O I l`), generated server-side with `crypto.getRandomValues`. That's 2.2 × 10¹² possible ids; with per-IP read limits, guessing a real card is impractical. The link is the only key to the card, like an unlisted video.

### Posting and sharing

1. On a `201` from `POST /cards`, the mailbox flag goes up and a paper tag slides out of the mailbox with the link written on it.
2. Tapping the tag calls `navigator.share({ title, text, url })` where available (mobile), otherwise copies to clipboard with a "Copied" stamp. Secondary options on the tag: WhatsApp, X, Messages (`sms:`), Email (`mailto:`), all as plain intent URLs.
3. Each option fires `card_shared { channel }`. The share text is fixed and friendly: "I sent you a postcard 🎄" plus the link; never the message itself.

### `/c/[id]` page

- Server component fetches the card (service role, only `live` cards and only the public fields) and renders `<head>` metadata: `og:title` "A postcard from {from\_name}", `og:description` "Day {n} of Twelve Days · {day line}", `og:image`, `twitter:card = summary_large_image`.
- `robots: noindex, nofollow` and `Referrer-Policy: no-referrer` on all `/c/*` responses.
- The body is the same scene app, told to start in receive mode with the card data already embedded (no second fetch). It calls `POST /open` once the card has risen out of the mailbox.
- `held` cards render a neutral preview ("A postcard is on its way") and, for anyone except the sender, a "This postcard is being checked" note. `recalled` and `removed` return a 410 page with an empty mailbox.
- `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` for live cards; the cache is purged with `revalidatePath` when a card's status changes.

### OG image

- `app/c/[id]/opengraph-image.tsx` with `next/og` (`ImageResponse`, 1200×630, Edge runtime).
- Layout: the day's painting as a tilted postcard on a warm wood or snow background, the placed stamps in the corner with a postmark (city, date), and "A postcard from Priya" in Fraunces. Fonts are loaded from the bundled `@fontsource` files.
- **Never** includes the message, the To name or the signature, so a preview in a group chat leaks nothing private.
- Cards are immutable, so images are cached forever at the CDN (`immutable`, 1 year) and keyed by card id. A recalled card's image is purged.
- Fallback for the site root: a static `opengraph-image.png` of the scene.

### Legacy prototype links

Old `/#c-...` links from the prototype keep working: the client decodes them with the existing `share.js` codec and shows the card read-only, with a small note "Sent before the post office opened". No delivery, no stamps.

### Mailhouse links

Cards in your mailhouse open in the scene at `/c/<id>` with a `?from=mailhouse` flag that skips the arrival animation and doesn't count as a new open.

## Analytics

**Decision:** PostHog for product analytics. Events that count something real (a card posted, a stamp unlocked, a card opened) are captured **on the server** after the database write commits, so ad blockers and refreshes can't skew them. UI events are captured on the client. Postgres stays the source of truth for business numbers; PostHog is for funnels, retention and trends.

### Setup

- `posthog-js` on the client, `posthog-node` in route handlers (flush with `await posthog.shutdown()` or `waitUntil` from `@vercel/functions` so events aren't lost when the function ends).
- Proxy through Next.js rewrites at `/ingest/*` so blockers don't drop events.
- `distinct_id` = the Supabase user id from day one. Because Google upgrade keeps the same id, no aliasing is needed except after a merge (`alias` anonymous → permanent).
- Autocapture off (the scene is one canvas, autocapture would only see noise). Session replay off. Exceptions go to Sentry.
- Super properties on every event: `app_version`, `is_anonymous`, `perf_tier` (high/medium/low/2d), `day_open` (latest open day for this user), `entry` (`direct`, `card_link`, `reply`).
- One typed wrapper: `track<E extends EventName>(name: E, props: EventProps[E])`, with the catalog below as a TypeScript union in `src/lib/analytics/events.ts`. Adding an event means adding a type.
- **Never** send message text, names, signatures or emails as properties. Card ids are fine.

### Event catalog

| Event | Side | When | Key properties |
| --- | --- | --- | --- |
| `app_opened` | client | Scene ready (first frame after fonts load) | `entry`, `load_ms`, `webgl` |
| `compose_started` | client | First character typed or first stroke on a fresh card | `day`, `is_reply` |
| `card_field_written` | client | A field loses focus with content (once per field per card) | `field` (`to`, `message`, `from`, `polaroid_title`, ...) |
| `signature_drawn` | client | Signature strip closed with strokes | `stroke_count`, `ms_spent` |
| `stamp_sheet_opened` | client | Stamp slot tapped | `owned_count` |
| `stamp_placed` | client | Stamp put on the card | `stamp_id`, `slot` |
| `card_post_attempted` | client | Mailbox tapped with a valid card | `day`, `stamp_count`, `has_signature` |
| **`card_posted`** | server | `post_card` committed | `card_id`, `day`, `stamp_ids`, `is_reply`, `chain_depth`, `has_signature`, `polaroid_kind`, `secrets_found`, `status` |
| `card_post_failed` | client | API error on post | `code` |
| **`card_shared`** | client | Share tag action | `card_id`, `channel` (`native`, `copy`, `whatsapp`, `x`, `sms`, `email`) |
| `card_link_viewed` | server | `/c/[id]` page rendered for a non-bot user agent | `card_id`, `status` |
| **`card_opened`** | server | `open_card` with `first_open = true` | `card_id`, `day`, `same_tz`, `is_reply`, `hours_since_posted` |
| `card_reopened` | client | Opened from the mailhouse | `card_id`, `box` |
| `card_flipped` / `polaroid_lifted` | client | Interactions on a received card | `card_id` |
| `reply_started` | client | "Send one back" tapped | `parent_card_id` |
| **`stamp_unlocked`** | server | Any new `user_stamps` row | `stamp_id`, `family`, `source` (`day`, `act`, `secret`, `gift`, `world`), `arrived_early` |
| **`secret_found`** | server | Word or doodle secret matched | `stamp_id`, `kind` |
| `stamp_book_opened` | client | Book opened | `owned_count`, `new_count` |
| `stamp_inspected` | client | Stamp lifted out of its mount | `stamp_id` |
| `mailhouse_opened` | client | Entered the mailhouse | `received_count`, `sent_count`, `unread_count` |
| `sign_in_prompt_shown` / `sign_in_started` | client | Plate shown / tapped | `surface` (`mailhouse`, `book`) |
| **`sign_in_completed`** | server | Google linked or signed in | `path` (`link`, `existing`), `merged` |
| `account_merged` | server | `merge_users` ran | `cards_moved`, `stamps_added` |
| `card_recalled` | server | Sender recalled a card | `card_id`, `was_opened` |
| `card_reported` | server | Report filed | `card_id`, `reason` |
| `content_rejected` | server | Moderation blocked or held a card | `categories`, `action` (`reject`, `hold`) |
| `perf_tier_changed` / `webgl_fallback_shown` | client | Quality dropped or 2D fallback used | `from`, `to`, `gpu` |

Bold rows are the ones Mayank asked for by name: postcards sent, stamps unlocked, shared, plus opens and sign-ins.

### Dashboards to set up in PostHog (day one)

- **Core loop funnel:** `app_opened` → `compose_started` → `card_post_attempted` → `card_posted` → `card_shared`.
- **Receive loop:** `card_posted` → `card_opened` (same `card_id`) → `reply_started` → `card_posted (is_reply)`.
- **Virality:** new users whose `entry = card_link`, divided by senders, per day (a simple K-factor).
- **Stamps:** `stamp_unlocked` by `source` per day; `secret_found` by `stamp_id` (shows which secrets are being discovered).
- **Retention:** users active on 2+ of the twelve days.
- **Health:** `card_post_failed` by `code`, `webgl_fallback_shown` by device.

A public "cards posted worldwide" number (for the world stamp and for tweeting) comes from Postgres via `GET /api/v1/world`, not from PostHog.

### Consent

PostHog runs with `persistence: 'localStorage+cookie'` only after the visitor hasn't opted out; a quiet "Analytics: on/off" toggle sits on the privacy page. Server-side events are tied to the user id, not cookies. If the site will be promoted in the EU/UK, switch PostHog to cookieless mode until consent; that is one config line.

## Security, abuse, moderation and privacy

The main risks are: someone using postcards to harass a person, scripted spam that pumps counters or abuses share previews, drawings that are obscene, and leaking who sent what to whom. Cheating at stamps is explicitly **not** a risk worth engineering against; nothing is scarce.

### Threats and controls

| Threat | Control |
| --- | --- |
| Scripted account creation | Turnstile on anonymous sign-in; Supabase's per-IP sign-in limit (30/hour default). |
| Card spam / counter pumping | Per-user and per-IP sliding windows (API table). World counter counts only cards from users with ≥ 1 card opened by someone else, so a lone script can't move it. |
| Harassing or hateful messages | Moderation on every post (below); report button on every received card; recall by sender; ban by admin. |
| Obscene drawings | Signature rendered server-side to a 512×192 PNG (`@resvg/resvg-js` from an SVG path) and checked by the image moderation model. Plus a size/ink-density sanity check. |
| Phishing via card text | Text is drawn on canvas, never made into links. URLs in messages are allowed as plain ink but never clickable, and the polaroid never fetches anything external. |
| XSS | No user text is rendered as HTML anywhere. DOM twins and admin views use React text nodes only. Strip control characters, bidi overrides (U+202A–U+202E, U+2066–U+2069) and zero-width characters at validation. |
| Card enumeration | 7-char random ids, read limit 120/min per IP, no listing endpoint, `noindex`. |
| Privilege escalation | Clients have SELECT-only RLS; writes only through API with server checks; service-role key only on the server (`server-only` import guard). Admin via env allowlist. |
| Merge hijack | Merge tickets are HMAC-signed, single use, 15-minute expiry, bound to the anonymous user's id and only redeemable by a non-anonymous session. |
| Link preview leakage | OG images and metadata never include message, To or signature. |

### Moderation pipeline

1. `POST /cards` sends `to + from + message + polaroid text` as one text input and the rendered signature PNG as an image input to `omni-moderation-latest` in a single request (timeout 2 s).
2. **Reject** (`422 content_rejected`, card stays in the sender's hands) if `sexual/minors`, `hate/threatening`, `harassment/threatening`, `self-harm/instructions` or `violence/graphic` are flagged, or any category score is ≥ 0.9.
3. **Hold** (`status = 'held'`, posted but not shown to receivers until reviewed) if any other category is flagged.
4. **Live** otherwise.
5. If the moderation call fails or times out, post as `held` and retry from a queue (a Postgres table polled by a Vercel cron every minute); release to `live` automatically when it passes. Receivers see "This postcard is being checked, it'll be here shortly."
6. **Reports:** 3 reports from distinct users on one card auto-hold it. Every report lands in the admin queue.
7. **Admin page** (`/admin`): queue of held and reported cards showing the full card face, with Release, Remove, and Ban sender. Banning sets `banned_at`, flips all that user's cards to `removed`, and blocks posting.

A self-harm signal on a *message* should not be treated purely as abuse: held cards flagged for self-harm show the receiver nothing different, but the admin view highlights them so Mayank can decide whether to reach out. Keep this simple; it's a postcard site, not a crisis service.

### Privacy

- **Stored per user:** a random user id, time zone, locale, the last From name used; for Google users also their email and Google name, which live in `auth.users` / `profiles.google_name` and are never returned by any endpoint except to the user themselves.
- **Stored per card:** what's on the card, the sender id, the sender time zone and posting time. No IP addresses are stored in tables (rate limiting uses hashed IPs in Redis with a 24-hour TTL).
- **Who sees what:** the sender sees whether a card was opened and when it was first opened, and how many people opened it; never who, unless they reply. Receivers see only what's on the card. Nobody can list another person's cards or stamps.
- **Delete account:** `DELETE /api/v1/account` recalls every sent card (links show "taken back"), deletes deliveries, stamps and the profile, then deletes the auth user. Gift copies already in other people's books stay, with the sender name kept as written on the card.
- **Export:** `GET /api/v1/account/export` returns JSON of profile, sent cards, received cards and stamps.
- **Privacy page** at `/privacy` in plain language, plus a contact email. Google's OAuth verification needs a privacy policy URL and an app home page; with only `openid email profile` scopes, verification is lightweight.
- **Children:** state that the site is for ages 13+ in the privacy page; no age gate.

### Platform hardening

- Security headers via `next.config.ts`: strict CSP (`default-src 'self'`; `img-src 'self' data: blob: <supabase storage>`; `connect-src 'self' <supabase> <posthog proxy> wss://<supabase realtime>`; `worker-src 'self' blob:`; `frame-ancestors 'none'`), HSTS, `X-Content-Type-Options: nosniff`, `Permissions-Policy` denying camera, mic and geolocation.
- Secrets only in Vercel env vars; preview deploys use a separate Supabase branch or project, never production data.
- Supabase: run the Security Advisor and fix every RLS warning before launch.
- Dependabot or Renovate on the repo; `npm audit` in CI.

## Client: scene, rendering and offline

**Decision:** keep the prototype's rendering approach (canvas-drawn card faces as textures, paper bend in the vertex shader, painted needle-card foliage, mutable `ctrl` object driven in `useFrame`) and port it to TypeScript inside Next.js. Add three new scene objects (stamp sheet, stamp book, mailhouse interior) and a quality system.

### Scene structure

- `app/page.tsx` and `app/c/[id]/page.tsx` render `<Experience initialCard? mode>`; `Experience` is loaded with `dynamic(() => import(...), { ssr: false })` and shows a painted, static poster image of the scene while three.js loads.
- A single `<Canvas>` for the whole app. Locations are **camera stations**, not routes: `desk` (card in hands), `mailbox`, `book`, `mailhouse`. A `useStation()` store animates the camera between them with damped springs (drei `CameraControls` with input disabled, or a custom lerp).
- The URL reflects the station with shallow routing (`?at=book`), so the back button returns to the card.
- Card faces stay as `CanvasTexture`s drawn by `src/card/draw.ts` (ported from `draw.js`). Redraw only on change; the caret blink redraws a small region.
- Hit-testing on the card uses UVs from R3F pointer events mapped to the zone maps in `draw.ts` (already how the prototype works).

### Mailhouse (in the scene)

- The cottage becomes a post office with a lit window. Tap the door: the camera goes inside to a wall of 24 wooden pigeonholes (**Received**) and a counter with a ledger and a spike of carbon copies (**Sent**).
- Received: each pigeonhole holds an envelope showing the sender's From name and the day stamp; unread ones have a red wax dot. Tap → card slides out and opens on the desk station. Older pages: a brass "earlier" handle swaps the wall.
- Sent: the ledger lists each sent card as a handwritten line (date, To name, day) with a status mark: posted (empty circle), opened (tick and time), replied (small envelope). Tap a line to view the carbon copy. Recall is a "take back" button on the carbon copy, with a confirmation.
- Replies to your cards arrive in Received automatically (`via = 'reply'`).
- **Realtime:** subscribe to `postgres_changes` on `deliveries` filtered by the user (new rows = replies) and on the user's sent cards' deliveries (first open). Either one raises the mailbox flag and puts a glow on the mailhouse window. Fall back to refetching `GET /me` every 60 s when the tab is visible if the socket drops.
- Data via TanStack Query (`['mailhouse', box]`, infinite query, 24 per page), invalidated by realtime events.

### Quality tiers and performance

| Tier | Chosen when | What changes |
| --- | --- | --- |
| High | Desktop or recent phone, `PerformanceMonitor` steady at 60 fps | DPR up to 2, postprocessing on, full foliage, 1,100 snowflakes, soft shadows |
| Medium | Monitor drops below 50 fps for 3 s | DPR 1.5, bloom only, foliage instances halved, 600 snowflakes |
| Low | Below 30 fps, or `navigator.hardwareConcurrency <= 4` on mobile | DPR 1, no postprocessing, baked shadow textures, 250 snowflakes |
| 2D | No WebGL, context creation fails, or context lost twice | Flat card using the same `draw.ts` canvases, CSS flip, simple mailbox button. All features still work. |

Budgets: first scene frame under 3.5 s on a mid-range Android over 4G; JS under 450 KB gzipped for the scene chunk; day art as AVIF/WebP at 1024×1536 under 350 KB. Use drei `useTexture` with `KTX2` for any large static textures, `<Preload all />` per station, and dispose textures on unmount.

Handle `webglcontextlost`: pause the loop, show the painted poster, rebuild on `webglcontextrestored`.

### Drafts and offline

- The card being written is autosaved to IndexedDB (`idb-keyval`) on every change, keyed by `clientNonce`. Reloading the page restores it exactly, including signature strokes.
- A service worker (Serwist, the maintained Workbox wrapper for Next.js) precaches the app shell, fonts, the scene models and the current day's art, so the scene loads offline.
- **Posting offline:** the mailbox door opens but the card waits at the slot with a note "Waiting for the post to collect…". The request retries on `online` with the same `clientNonce` (idempotent). If the tab closes, the draft is still in IndexedDB and is offered next time.
- **Opening a card offline:** `/c/[id]` needs the network the first time; cards already opened are cached by the service worker for re-reading.

### Other edge cases

- Fonts: keep `@fontsource` bundling; wait for `document.fonts.load` (max 2.5 s) before first card draw, as the prototype does.
- Text input: keep the hidden `<textarea>` approach for IME, emoji and mobile keyboards. Limit counts by grapheme (`Intl.Segmenter`) so emoji don't break limits.
- Very long words and RTL text: wrap by grapheme; render RTL lines right-aligned (detect with a strong-direction check).
- Orientation change and iOS Safari address bar resizes: R3F handles resize; recompute card framing on `resize`.
- Multiple tabs: TanStack Query + BroadcastChannel to keep book and mailhouse in sync.
- A card the user sent, opened by themselves: shows in "sender view" (no gift animation, no delivery).

## Repository, environment and deployment

**Decision:** one Next.js app at the repo root (no monorepo), TypeScript strict, `src/` layout, server-only code fenced with the `server-only` package so it can never be bundled for the browser.

### Folder structure

```text
.
├─ app/
│  ├─ layout.tsx                 # fonts, PostHog provider, Supabase session provider
│  ├─ page.tsx                   # scene, compose mode
│  ├─ c/[id]/page.tsx            # scene, receive mode + metadata
│  ├─ c/[id]/opengraph-image.tsx # share image
│  ├─ auth/callback/route.ts     # OAuth code exchange
│  ├─ privacy/page.tsx
│  ├─ admin/                     # moderation queue, stamps, days, trainer (allowlist)
│  └─ api/v1/
│     ├─ me/route.ts
│     ├─ stamps/route.ts, stamps/seen/route.ts
│     ├─ cards/route.ts
│     ├─ cards/[id]/route.ts, cards/[id]/open/route.ts, cards/[id]/report/route.ts
│     ├─ mailhouse/route.ts, mailhouse/[cardId]/route.ts
│     ├─ account/merge-ticket/route.ts, account/merge/route.ts, account/export/route.ts, account/route.ts
│     ├─ world/route.ts
│     └─ admin/...
├─ src/
│  ├─ scene/                     # client only: Experience, Stage, World, Postcard, Mailbox, Tree,
│  │                              # StampSheet, StampBook, Mailhouse, Snow, foliage.ts, stations.ts, quality.ts
│  ├─ card/                      # draw.ts, zones.ts, signature-pad.ts, signature-codec.ts, legacy-hash-codec.ts
│  ├─ state/                     # zustand stores: card draft, station, ui
│  ├─ data/                      # TanStack Query hooks: useMe, useStamps, useMailhouse, usePostCard
│  ├─ shared/                    # zod schemas, types, constants (limits, stamp ids, days) used by both sides
│  ├─ lib/
│  │  ├─ supabase/browser.ts, supabase/server.ts, supabase/admin.ts (server-only)
│  │  ├─ analytics/events.ts, analytics/client.ts, analytics/server.ts
│  │  ├─ time/unlock.ts           # unlockInstant, isDayOpen(now, tz)
│  │  └─ ids.ts                   # base58 card ids
│  └─ server/                     # server-only business logic
│     ├─ cards/post.ts, cards/open.ts, cards/postmark.ts
│     ├─ stamps/award.ts, stamps/words.ts, stamps/dollarp.ts, stamps/doodles.ts
│     ├─ moderation.ts, ratelimit.ts, merge.ts, errors.ts, admin.ts
│     └─ og/                      # OG image layout helpers
├─ public/                       # poster image, icons, manifest, static paper texture
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/                # 0001_core.sql, 0002_rls.sql, 0003_functions.sql, 0004_cron.sql ...
│  ├─ seed/                      # days.sql, stamps.sql, triggers.sql (dev triggers only)
│  └─ tests/                     # pgTAP: rls.test.sql, post_card.test.sql, merge.test.sql
├─ tests/
│  ├─ unit/                      # vitest
│  ├─ e2e/                       # playwright
│  └─ fixtures/signatures/       # doodle samples + 50+ plain signatures
├─ docs/system-design.md         # this document
├─ CLAUDE.md, AGENTS.md          # existing project rules, keep
└─ next.config.ts, tsconfig.json, vitest.config.ts, playwright.config.ts, .env.example
```

Production secret triggers and doodle templates are **not** in the repo: they're inserted through the admin page or a one-off SQL run against production. The repo is public.

### Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | all | Canonical origin for links and OG |
| `NEXT_PUBLIC_SUPABASE_URL` | all | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | all | Client key (the new publishable key; legacy name: anon key) |
| `SUPABASE_SECRET_KEY` | server | Server key that bypasses RLS (legacy name: service\_role) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | all | Turnstile widget; the secret is set inside Supabase Auth settings |
| `MERGE_TICKET_SECRET` | server | 32+ random bytes for HMAC |
| `OPENAI_API_KEY` | server | Moderation API only |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | server | Rate limiting |
| `NEXT_PUBLIC_POSTHOG_KEY`, `POSTHOG_HOST` | all / server | Analytics |
| `SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | all / build | Errors and source maps |
| `ADMIN_EMAILS` | server | Comma-separated Google emails allowed into `/admin` |
| `PREVIEW_ALL` | server | `true` on preview deploys only |
| `RESEND_API_KEY` | server | Phase 5 email |

### Environments and deploys

- **Local:** `supabase start` (Docker) + `next dev`. Seed creates the 12 days, the catalog and dev-only triggers ("testword").
- **Preview:** every pull request gets a Vercel preview wired to a Supabase **staging** project (or Supabase branching), with `PREVIEW_ALL=true`.
- **Production:** `main` auto-deploys to Vercel. Migrations run with `supabase db push` from a GitHub Action on merge to `main`, *before* the Vercel promotion (use Vercel's deploy hook after the migration job). Migrations must be backwards compatible with the currently deployed app (add columns first, remove later).
- **Domain (open question):** pick a short one; it appears on every link.
- **CI (GitHub Actions):** typecheck, lint, vitest, `supabase test db` against a local stack, Playwright against the preview URL. Block merge on red.
- **Rollback:** Vercel instant rollback for the app; migrations are forward-only, so ship a fix-forward migration if needed.

### Observability

- Sentry for client and server errors, with release tags from the git SHA.
- Vercel logs for API latency; alert if `POST /cards` p95 goes above 1.5 s or 5xx rate above 1% for 5 minutes (Sentry alerts).
- Supabase dashboard for database load; add `pg_stat_statements` checks for slow queries before launch.
- A tiny `/admin/stats` page reading Postgres directly: cards today, opens today, held cards, reports open.

## Testing

**Decision:** test the rules hard and the pixels lightly. Most bugs that would hurt here are in unlock timing, stamp awards, RLS and merging, which are all pure functions or SQL and cheap to test. The 3D scene gets smoke tests and screenshot checks of the 2D card faces.

| Layer | Tool | What it covers |
| --- | --- | --- |
| Unit | Vitest | `unlockInstant` across zones and DST (table of 12 zones × 12 days incl. UTC+14, UTC−12, Asia/Kolkata, America/St\_Johns); word normaliser and matcher (accents, hyphens, scripts, 4-word runs, no false hit on "thank" inside "thanksgiving" unless intended); kind-act rules; postmark city, ink and accident determinism; base58 ids; signature codec round trip; legacy hash codec; zod schemas (limits, bidi stripping, grapheme counting). |
| Doodles | Vitest + fixtures | Every template-family fixture is recognised; **0 matches across the 50+ plain-signature corpus**; runtime under 5 ms per signature. |
| Database | pgTAP (`supabase test db`) | RLS: user A can't read B's profile, stamps, deliveries or cards; anonymous key can't write anything; `private` schema unreachable. `post_card`: idempotent on nonce, rejects unowned stamps, serials increase without gaps under 20 concurrent posts. `open_card`: gifts once, never to the sender. `merge_users`: union, earliest wins, counters recomputed. |
| API integration | Vitest against local Supabase | Each route: happy path, 401, 429 (with a tiny limit in test env), validation errors, moderation reject/hold (moderation client mocked). |
| End-to-end | Playwright (Chromium + WebKit, mobile viewport) | See scenarios below. Uses `window.__postcard` test hooks (already in the prototype) to drive the card without pixel hunting, and the `?now=` override for dates. |
| Visual | Playwright screenshots of `draw.ts` canvases rendered in a test page | Writing side, polaroid, stamp with postmark, signature ink. Compared with a 0.5% threshold. Not the 3D scene (GPU noise). |
| Performance | Lighthouse CI on the preview URL, plus a manual check on a mid-range Android | Budgets in the Client section. |
| Load | k6 against staging | 50 posts/s and 300 opens/s for 5 minutes with p95 under 800 ms, before launch day. |

### End-to-end scenarios (must pass before each phase is done)

1. **Send and receive:** context A writes, signs, posts, gets a `/c/` link; context B opens it; B's book gains the gifted stamp with "Gift from A"; A's mailhouse shows "opened".
2. **Reply loop:** B replies; A's received box gets the reply without A opening any link; A's mailbox flag rises in real time.
3. **Secrets:** posting "let it snow" (dev trigger) reveals the stamp and auto-places it; drawing the fixture star in the signature does the same.
4. **Unlock timing:** with `?now=` set to 23:59 local on Dec 15 in `Asia/Kolkata`, Day 2 is open and Day 3 is locked; at 00:00 Day 3 opens.
5. **Upgrade:** anonymous user posts 2 cards, links Google (mocked OAuth provider in test env via Supabase's test helpers or a seeded identity), same user id, same data.
6. **Merge:** anonymous user on device B signs into an existing Google account; B's stamps and cards appear under the permanent user.
7. **Moderation:** a flagged message stays in hand with the kind note; a held card shows "being checked" to the receiver.
8. **Offline post:** go offline, post, see the waiting note, go online, card posts once.
9. **2D fallback:** launch with WebGL disabled; compose, post and receive still work.
10. **Recall and delete:** sender recalls; receiver's link shows "taken back"; account deletion removes everything listed in Privacy.

### Manual pre-launch checklist

- Real devices: iPhone Safari, Android Chrome, Instagram and X in-app browsers, desktop Chrome/Safari/Firefox.
- Share previews render correctly in WhatsApp, iMessage, X, Slack and Discord (use each platform's debugger where it exists).
- Google OAuth consent screen shows the right name, logo and privacy URL.

## Build plan

Six phases. **Phases 0–3 are the launch cut (done by Dec 13)**; Phases 4–5 ship during the twelve days as "new things in the post office" moments. Each phase ends with its acceptance checks passing in CI and on a preview deploy. Build in this order; don't start a phase until the previous one's checks pass.

Instructions for the coding agent: work on a branch per phase, keep commits small, follow `CLAUDE.md` and `AGENTS.md` in the repo, and never weaken an acceptance check to make it pass.

### Phase 0: Foundation (Dec 8–9)

Port the prototype to Next.js 16 + TypeScript + R3F 9 with no visible change, and stand up the infrastructure.

- Create the Next.js app at the repo root; move prototype code into `src/scene` and `src/card`, converting to TypeScript.
- Upgrade to React 19, R3F 9, drei 10, postprocessing 3; fix breaking changes.
- Create Supabase staging and production projects; add migrations `0001_core.sql`, `0002_rls.sql`; seed days and stamps.
- Enable anonymous auth with Turnstile; implement `POST /api/v1/me`.
- Vercel project, env vars, Sentry, PostHog proxy, GitHub Actions CI.

Acceptance:

- [ ] Production URL renders the scene identical to the prototype preview (side-by-side screenshot review), including writing on the card and the mailbox flight.
- [ ] A first visit creates an anonymous user and a `profiles` row with the right time zone.
- [ ] `supabase test db` passes RLS tests for every table; the client key cannot insert into any table.
- [ ] CI runs typecheck, lint, unit and db tests on every PR.
- [ ] Lighthouse performance ≥ 70 on mobile for `/`.

### Phase 1: Real postcards (Dec 9–11)

- `post_card` / `open_card` functions, `POST /cards`, `GET /cards/:id`, `POST /cards/:id/open`, idempotency, rate limits.
- Moderation pipeline with reject/hold/live and the held-retry cron.
- `/c/[id]` page with metadata and the OG image; `noindex`; legacy hash links.
- Share tag after posting (native share, copy, intents).
- Mailhouse v1: the post office interior, Received and Sent with statuses, open from mailhouse, recall.
- Replies: "Send one back" sets `parentId`; reply auto-delivers.
- Draft autosave to IndexedDB.
- Analytics: `app_opened`, `compose_started`, `card_posted`, `card_shared`, `card_opened`, `reply_started`, `mailhouse_opened`.

Acceptance:

- [ ] E2E scenarios 1, 2 (without realtime), 7 and 10 pass.
- [ ] Posting the same card twice with one nonce creates one row.
- [ ] Share previews show day art and "A postcard from {name}" in WhatsApp and iMessage, and never the message.
- [ ] A link preview bot fetching `/c/[id]` does not create a delivery.
- [ ] p95 `POST /cards` under 1 s on staging, including moderation.

### Phase 2: Stamps (Dec 11–12)

- Stamp catalog, masked view, `GET /stamps`, day unlocks by time zone, `grant_day_stamps`.
- Stamp sheet on the card (1–3 slots), ownership checks, gifts on open with "Gift from" captions and "arrived early".
- Postmarks (city, date, ink, first day, accidents) and real serials.
- Kind acts available at launch: First Post, Pen Pal, Far and Wide.
- Word secrets (server matching, auto-placement, gold glow reveal) with the 2 launch secrets.
- Stamp book v1 in the scene: pages, mounts, captions, locked states, sparkle for new.
- Admin: publish day art, release stamps, manage triggers.
- Analytics: `stamp_unlocked`, `secret_found`, `stamp_placed`, `stamp_book_opened`.

Acceptance:

- [ ] E2E scenarios 3 (words part) and 4 pass.
- [ ] Unit tests for unlock timing cover the 12×12 zone/day table.
- [ ] Gifted stamps appear in the receiver's book with the sender's From name; opening twice gifts nothing new.
- [ ] 20 concurrent posts of the same stamp produce serials 1–20 with no gaps or duplicates.
- [ ] No secret trigger phrase appears anywhere in the client bundle (grep the build output in CI).

### Phase 3: Accounts, hardening, launch (Dec 12–13)

- Google sign-in via identity linking; merge tickets and `merge_users`; "Claim your PO box" plate; in-app browser detection.
- Privacy page, account export and delete, analytics opt-out.
- Reports and the admin moderation queue; ban.
- Quality tiers, 2D fallback, context-loss handling, reduced motion, DOM twins for accessibility.
- Security headers and CSP; Security Advisor clean.
- Load test, device matrix, share-preview checks, Google OAuth consent screen.

Acceptance:

- [ ] E2E scenarios 5, 6 and 9 pass.
- [ ] Signing in with Google keeps the same user id and all data; second-device merge works.
- [ ] k6 targets met on staging.
- [ ] Every item in the manual pre-launch checklist ticked.
- [ ] Day 1 art and the 6 Dec 14 stamps uploaded to production.

**Launch: Dec 14, 00:00 in the earliest time zone (Dec 13, 10:00 UTC).**

### Phase 4: Signatures and doodles (Dec 14–18)

- Signing strip, pointer capture, ink rendering, codec, server validation, signature in moderation.
- `/admin/trainer`, $P recogniser, rule checks, fixture corpus, North Star doodle secret live.
- Realtime mailbox flag for opens and replies.
- Remaining kind acts (Chain Letter, Night Owl) and later word secrets, released one at a time.

Acceptance:

- [ ] E2E scenarios 2 (with realtime), 3 (doodle part) and 8 pass.
- [ ] Doodle false-positive corpus: 0 matches on 50+ plain signatures.
- [ ] Signature payload under 8 KB for a 64-stroke worst case.

### Phase 5: Community extras (Dec 18–25 and after)

- World counter, `g-10k` world stamp, postmark map of cities.
- "Share my album" image.
- Optional email: "Someone replied to your postcard" for Google users who opt in (Resend), max 1 email per day.
- Twelfth Night stamp (Jan 5).

Acceptance:

- [ ] World counter excludes cards from users with no opened cards.
- [ ] Album image shows found secrets and "?" for the rest, and contains no names other than the owner's chosen display name.

## Open questions and risks

### Decisions for Mayank

Each has a working default so the build doesn't wait.

| Question | Default used in this doc |
| --- | --- |
| Unlock dates | Dec 14 (Day 1) to Dec 25 (Day 12), editable in the `days` table |
| Domain name | None yet; `NEXT_PUBLIC_SITE_URL` makes it a one-line change. Short is better: it's in every link. |
| Stamps per card | Up to 3 (launch may show 1 slot) |
| Day stamps: dedicated drawings or cropped from the daily paintings | Cropped, so only the 5 non-day launch stamps need drawing |
| Final secret words and doodle shapes | Stamp doc placeholders: "thank you", Merry Christmas in other languages, star |
| Can one link be opened by several people (e.g. posted in a group chat) | Yes: each opener gets the gifts and a mailhouse copy; the sender sees an open count |
| Moderation provider | OpenAI `omni-moderation-latest` (free); swappable behind `moderate()` |
| Reply emails | Off at launch; opt-in in Phase 5 |
| Data region | Mumbai (Supabase `ap-south-1`, Vercel `bom1`) |

### Risks

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Six days is tight for Phases 0–3 | High | The cut line is explicit; signatures and doodles are already moved after launch. If Phase 3 slips, launch anonymous-only and ship Google sign-in on Dec 15; nothing in the data model changes. |
| R3F 9 / React 19 upgrade breaks parts of the scene | Medium | Do it first in Phase 0, alone, with a screenshot comparison before adding features. Fallback: stay on Next.js 15 with React 18 + R3F 8 for launch (supported combination). |
| Mobile GPU performance with realistic foliage | Medium | Quality tiers and the 2D fallback; test on a mid-range Android on day 1 of the build, not day 5. |
| Google OAuth consent screen review | Low | Basic scopes only; set it up in Phase 0 so any review runs in parallel. |
| A card goes viral with abusive content | Low | Moderation before publish, report auto-hold, recall, admin queue, OG images never show message text. |
| Doodle recognition fires on normal signatures | Medium | Rule checks on top of $P, a 50-signature false-positive gate in CI, conservative thresholds; ship only North Star first. |
| Analytics blocked or skewed | Medium | Counted events are server-side; client proxy through `/ingest`. |

### Sources

- [Supabase: Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) and [Convert an anonymous user](https://supabase.com/docs/guides/auth/auth-anonymous/convert)
- [Supabase: Identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking)
- [Supabase: Publishable and secret API keys](https://supabase.com/docs/guides/api/api-keys)
- [Next.js 16](https://nextjs.org/blog/next-16) and [Next.js blog](https://nextjs.org/blog)
- [React Three Fiber v9 migration guide](https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide)
- [OpenAI Moderation guide](https://developers.openai.com/api/docs/guides/moderation)
- [Twelve Days: stamp collection design](https://claude.ai/artifact/FG1233utSLZTd1MiVZYXLQ)
- [Prototype repo](https://github.com/geraltx06/christmas-advent-2026)
