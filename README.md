<div align="center">

# CINEVA

### AI-Powered Cinematic Movie Ticket Booking Platform

[![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React Three Fiber](https://img.shields.io/badge/Three.js-3D_Auditorium-049EF4?style=for-the-badge&logo=threedotjs&logoColor=white)](https://docs.pmnd.rs/react-three-fiber)
[![Firebase Firestore](https://img.shields.io/badge/Cloud_Firestore-ACID_Locks-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Stripe](https://img.shields.io/badge/Stripe-Verified_Webhooks-635BFF?style=for-the-badge&logo=stripe&logoColor=white)](https://stripe.com/)
[![Vitest](https://img.shields.io/badge/Vitest-17_Tests_Passing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

**Film-style GSAP camera choreography • Dynamic poster-driven color grading • Fullscreen 3D seat map with 360° mouse-gyroscope seat POV • Tool-calling AI concierge • Theater Owner & Admin consoles**

[Live Demo](https://cineva-three.vercel.app) • [Explore Code](https://github.com/Akashvg2005/CINEVA) • [Deploy to Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAkashvg2005%2FCINEVA) • [Quick Start](#-quick-start)

</div>

---

## Live Deployment

- **Live Production App:** **[https://cineva-three.vercel.app](https://cineva-three.vercel.app)**
- **GitHub Repository:** **[github.com/Akashvg2005/CINEVA](https://github.com/Akashvg2005/CINEVA)**
- **1-Click Clone & Deploy:** [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAkashvg2005%2FCINEVA)

---

## Highlights

- **Cinematic Visual Experience**
  - Full-bleed **GSAP-choreographed hero trailer** with film-style camera drift, shallow depth-of-field bokeh, 2.39:1 letterbox cues, and real `.m4v`/`.mp4`/YouTube trailer playback.
  - **Dynamic Poster Color Grading** that shifts ambient lighting and accent tokens (`--cineva-accent`, `--cineva-secondary`) to match the focused movie.
  - **Framer Motion** poster carousel with spring physics and genre filtering.

- **Interactive 3D Auditorium & 360° Seat POV**
  - **React Three Fiber + `@react-three/drei`** 3D auditoriums across **4 distinct screen layouts** (`curved-imax`, `intimate-salon`, `twin-aisle-atmos`, `orchestra-balcony`).
  - **Fullscreen 3D Mode** with floating camera & checkout HUD (`Fullscreen 3D` + `Escape`).
  - **360° Mouse-Gyroscope Seat View:** Clicking any seat smoothly glides the camera into eye-level POV inside that seat; moving your mouse (or mobile gyroscope) pans a full **360°** around neighboring seats, aisles, rear rows, and the glowing projection booth.
  - **Full Keyboard & Screen Reader Accessibility:** Roving-tabindex `role="grid"` seat matrix (`Arrow` keys, `Enter`/`Space`, `Home`/`End`), `aria-live` status announcements, and a **Reduced Motion** toggle disabling GSAP & 3D camera motion.

- **Server-Authoritative Concurrency & Stripe Payments**
  - **10-Minute Seat Holds (up to 8 seats):** Redis Lua scripts when `REDIS_URL` is available, with automatic fallback to **Cloud Firestore ACID transactions** (`seatHolds/{showId}_{seatId}`).
  - **Zero Double Booking:** Enforced atomically via `confirmedSeatLocks/{showId}_{seatId}` inside Firestore transactions.
  - **Stripe Test Mode & Idempotent Webhooks:** Bookings confirm **exclusively** inside `processStripeWebhook` after `stripe.webhooks.constructEvent` signature verification and `webhookEvents/{eventId}` deduplication. Never collects or stores card data.
  - **Digital QR Pass:** Scannable QR ticket stub (`/tickets/[bookingCode]`) with one-click high-DPI PNG ticket download.

- **AI Features & Real-Time Movie Catalog**
  - **Tool-Calling AI Booking Assistant:** Understands requests like *"two seats for the 7pm show this Friday near the center"* using `search_shows`, `get_seat_suggestions`, and confirmation-guarded `hold_seats` (never completes payment itself). Works with **OpenAI, Anthropic, Gemini**, or a built-in zero-key local engine.
  - **Smart Seat Suggestion Engine:** Scores contiguous, non-aisle-splitting blocks by `center`, `aisle`, `couples`, and `quiet` rows.
  - **Embedding Recommendations:** Ranks movies from confirmed watch history + mood tags using cosine similarity over 64-dim semantic vectors.
  - **Spoiler-Free Review Summaries:** Strips spoiler-tagged reviews and plot keywords before summarizing.
  - **Real-Time Live Movies (Zero API Key):** Sync & search live releases, high-res posters, and `.m4v` trailers from Apple's live cinema feeds (with optional `TMDB_API_KEY` support) directly inside `/theater` and `/admin`.

- **Multi-Role Portals (`USER`, `THEATER_OWNER`, `ADMIN`)**
  - **Theater Partner Portal (`/theater`):** Theater owners can register their own cinema, generate 3D auditorium screens, schedule screenings, edit timings/formats/languages/prices inline, and sync live releases.
  - **Admin Console (`/admin`):** Box office revenue analytics, catalog publishing, and global showtime pricing management.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| **3D & Motion** | Three.js, React Three Fiber, `@react-three/drei`, GSAP, Framer Motion |
| **Database & Locks** | Firebase Cloud Firestore (`firebase-admin` ACID transactions), optional Redis (`ioredis`) |
| **Auth** | NextAuth.js v5 (`Credentials` + JWT roles: `USER`, `THEATER_OWNER`, `ADMIN`) |
| **Payments** | Stripe Checkout (Test Mode) + verified idempotent webhooks, `qrcode` |
| **AI / LLM** | Provider-agnostic tool-calling wrapper (OpenAI / Anthropic / Gemini / Local fallback) |
| **Validation & Tests** | Zod, Vitest |

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/Akashvg2005/CINEVA.git
cd CINEVA
npm install --legacy-peer-deps
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Set your Firebase Cloud Firestore credentials (choose one):
- `FIREBASE_SERVICE_ACCOUNT_JSON` (single-line JSON from Firebase Console → Project Settings → Service Accounts)
- `GOOGLE_APPLICATION_CREDENTIALS` (path to downloaded service account JSON file)
- `FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"` (for local Firestore Emulator)

### 3. Seed Cloud Firestore

```bash
npm run db:seed
```

Seeds **10 movies**, **3 cinemas**, **4 screens**, **112 showtimes**, reviews, semantic embeddings, and demo accounts:

| Role | Email | Password | Portal |
| --- | --- | --- | --- |
| **Member** | `demo@cineva.film` | `cineva123` | `/` & `/tickets` |
| **Theater Owner** | `owner@cineva.film` | `owner123` | `/theater` |
| **Admin** | `admin@cineva.film` | `admin123` | `/admin` |

### 4. Run Locally & Test

```bash
npm run dev       # Start app at http://localhost:3000
npm test          # Run 17 Vitest tests (seat holds, webhooks, AI features)
npm run lint      # ESLint check
npm run build     # Production build
```

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `FIREBASE_PROJECT_ID` | Yes | Firebase project ID |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | For cloud Firestore | Single-line Firebase Admin service account JSON |
| `GOOGLE_APPLICATION_CREDENTIALS` | Alternative | Path to Firebase service account JSON file |
| `FIRESTORE_EMULATOR_HOST` | For local emulator | e.g. `127.0.0.1:8080` |
| `REDIS_URL` | No | Redis URL for distributed holds; falls back to Firestore ACID transactions when omitted |
| `AUTH_SECRET` | Yes | Secret for NextAuth JWT signing |
| `NEXTAUTH_URL` | Yes | Public URL (e.g. `http://localhost:3000`) |
| `STRIPE_SECRET_KEY` | For real Stripe | Stripe test secret key (`sk_test_...`) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | For real Stripe | Stripe test publishable key (`pk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Yes | Stripe webhook signing secret (`whsec_...`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Base URL for Stripe Checkout redirects |
| `ENABLE_STRIPE_TEST_SIMULATOR` | Optional | Set `"true"` to enable local signed webhook simulator when `STRIPE_SECRET_KEY` is unset |
| `LLM_PROVIDER` | Optional | `openai`, `anthropic`, `gemini`, or `local` |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | Optional | Enables remote LLM tool calling & embeddings; falls back to local engine when unset |
| `TMDB_API_KEY` | Optional | Optional override for live movie sync; uses Apple's zero-key live movie & trailer feed by default |

---

## Architecture & Mocked / Fallback Components

- **Seat Holds & Zero Double Booking:** [src/lib/seat-holds.ts](src/lib/seat-holds.ts) uses Redis Lua scripts if `REDIS_URL` is reachable and falls back to Firestore `db.runTransaction` on `seatHolds/{showId}_{seatId}` and `confirmedSeatLocks/{showId}_{seatId}`.
- **Stripe Test-Mode Simulator (Fallback Only):** When `STRIPE_SECRET_KEY` is unset and `ENABLE_STRIPE_TEST_SIMULATOR="true"`, `/checkout/simulator` signs a genuine `checkout.session.completed` payload using `stripe.webhooks.generateTestHeaderString` and dispatches it through the real verified, idempotent `processStripeWebhook` handler. No card numbers are ever collected or stored.
- **Seed Posters & Trailers:** Bespoke local SVG posters/backdrops in `public/posters/` and `public/backdrops/`, GSAP trailer reels for seeded films, and live `.m4v` trailers + posters when syncing via the Apple Live Feed in `/theater` or `/admin`.
- **AI Local Fallback:** When no LLM API key is configured, [src/lib/llm.ts](src/lib/llm.ts) and [src/lib/embeddings.ts](src/lib/embeddings.ts) run a deterministic natural-language tool-calling parser, spoiler-filtering review synthesizer, and 64-dim semantic cinema feature embedding.
