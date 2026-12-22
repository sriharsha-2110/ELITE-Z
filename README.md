# elite<span style="color:#8B5CF6">Z</span> — Personal Cloud File Transfer Platform

> **Your Files. Your Devices. One Space.**

**eliteZ** is a private, single-user personal cloud file-transfer web application built to move attachments from **WhatsApp on Android** straight to your **laptop**, using **Google Drive** as the real storage backend and a single **Node.js + Express** server hosted on **Render**.

---

## Key Features

- **Real Google Drive Storage**: Automatically creates and manages a private `eliteZ` folder using the minimum-necessary `drive.file` OAuth scope. Zero database required.
- **Single-User Privacy**: Restricted via verified `ALLOWED_EMAIL` allowlist. Encrypted AES-256-GCM HTTP-only session cookies with automatic OAuth token refresh. No tokens are ever stored in `localStorage`.
- **Android PWA + WhatsApp Share Target**: Installable Progressive Web App with `share_target` support. Service Worker intercepts `POST /share-target`, buffers files safely in IndexedDB (even across login redirects), and auto-uploads directly to Google Drive.
- **Large-File Resumable Uploads**: Direct browser-to-Google-Drive chunked resumable uploads (`5 MiB` chunks, `Content-Range` recovery, automatic retries with exponential backoff, real-time progress bar, cancel & retry).
- **Streaming Downloads & Fallback Share**: Persistent Express server on Render streams large downloads/previews and multipart share uploads with zero serverless 4.5 MB body cap or function-count limit.
- **Complete File Manager**: Search, 8 automatic MIME/extension categories with live counts, sort (newest, oldest, name, size), grid & list views, multi-select, bulk delete, inline PDF/image/video/audio/text previews, and file details modal.
- **Application Storage Management**: Live calculation across all files in the `eliteZ` folder against a configurable 10 GB app limit (80% warning, upload block at limit), plus real Google Drive account quota display.
- **Hardened Security**: OAuth `state` + PKCE (`S256`), CSRF Origin/Referer + custom header verification, strict filename sanitization, Drive folder ownership validation on every file operation, rate limiting, and security headers.

---

## Project Structure

```text
ELITE-Z/
├── server/                     # Express + TypeScript backend (compiled to dist-server/)
│   ├── index.ts                # HTTP server entry point (Render PORT binding + graceful shutdown)
│   ├── app.ts                  # Express app, security headers, /healthz, static dist/, SPA fallback
│   ├── routes/                 # auth.ts, files.ts, upload.ts, storage.ts, share.ts
│   └── utils/                  # config, crypto, cookies, csrf, errors, auth, drive, validation
├── shared/
│   └── types/index.ts          # Shared types, categorization, constants
├── frontend/                   # React + Vite + TypeScript + Tailwind CSS (built to dist/)
│   ├── index.html
│   ├── public/
│   │   ├── manifest.json       # PWA manifest + Web Share Target config
│   │   ├── service-worker.js   # Share target interception + offline shell
│   │   ├── offline.html
│   │   └── icons/              # favicon.svg + generated PNG icons
│   └── src/
│       ├── components/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       ├── types/
│       └── utils/
├── scripts/
│   └── generate-icons.mjs      # Regenerates crisp PWA PNG icons
├── render.yaml                 # Render Blueprint deployment config
├── .env.example
├── package.json
├── tsconfig.json               # Frontend + shared typecheck
├── tsconfig.server.json        # Backend + shared build config
└── vite.config.ts
```

---

## API Routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/healthz` | Render health check endpoint |
| `GET` | `/api/auth/google` | Initiates Google OAuth 2.0 + PKCE flow |
| `GET` | `/api/auth/callback` | Validates state, enforces `ALLOWED_EMAIL`, seals session cookie, creates `eliteZ` folder |
| `POST` | `/api/auth/logout` | Revokes token (best-effort) and clears HTTP-only session cookie |
| `GET` | `/api/auth/session` | Returns session status (`?refresh=1` re-verifies Drive folder) |
| `GET` | `/api/files` | Lists files inside `eliteZ` with search, category filter, sort, pagination & counts |
| `GET` | `/api/files/:id` | Gets metadata for a verified file in `eliteZ` |
| `DELETE` | `/api/files/:id` | Permanently deletes a verified file from Google Drive |
| `GET` | `/api/files/:id/download` | Streams file (`?inline=1` for preview, supports HTTP `Range` requests) |
| `POST` | `/api/upload/session` | Checks limits/duplicates and returns a Google Drive resumable upload session URL |
| `GET` | `/api/storage` | Computes real usage across all `eliteZ` files + Drive account quota |
| `POST` | `/api/share` | Streaming multipart fallback endpoint (also mounted at `POST /share-target`) |

---

## Deploy to Render (Step by Step)

### Step 1: Connect GitHub to Render
1. Go to https://dashboard.render.com/ and sign in with **GitHub**.
2. Click **New + → Web Service** (or **New + → Blueprint** to auto-read `render.yaml`).
3. Select repository **`sriharsha-2110/ELITE-Z`**, branch **`main`**.
4. Confirm settings:
   - **Runtime:** `Node`
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npm start`
   - **Plan:** `Free`
   - **Health Check Path:** `/healthz`

### Step 2: Add Environment Variables on Render
Add these variables in Render's **Environment** section:

| Key | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Your Google OAuth Client ID (`...apps.googleusercontent.com`) |
| `GOOGLE_CLIENT_SECRET` | Your Google OAuth Client Secret (`GOCSPX-...`) |
| `ALLOWED_EMAIL` | Your exact Gmail address |
| `SESSION_SECRET` | Auto-generated in Blueprint, or run `python -c "import secrets; print(secrets.token_hex(32))"` |
| `DRIVE_FOLDER_NAME` | `eliteZ` |
| `APP_STORAGE_LIMIT_BYTES` | `10737418240` |
| `MAX_FILE_SIZE_BYTES` | `2147483648` |
| `NODE_ENV` | `production` |

> `APP_URL` and `GOOGLE_REDIRECT_URI` can be set right after Render gives you your live `https://YOUR-APP.onrender.com` URL (Render also injects `RENDER_EXTERNAL_URL` automatically as a fallback).

Click **Create Web Service / Deploy** and wait for the build to finish.

### Step 3: Update Google Cloud Console & Finalize URL
Once Render shows your live URL (e.g. `https://elitez-xxxx.onrender.com`):
1. In Render → **Environment**, set:
   - `APP_URL` = `https://YOUR-APP.onrender.com`
   - `GOOGLE_REDIRECT_URI` = `https://YOUR-APP.onrender.com/api/auth/callback`
2. In **Google Cloud Console → APIs & Services → Credentials → your OAuth Web Client**:
   - **Authorized JavaScript origins**: `https://YOUR-APP.onrender.com`
   - **Authorized redirect URIs**: `https://YOUR-APP.onrender.com/api/auth/callback`
   - Click **Save**.
3. Wait 1–2 minutes for Google to propagate, then open `https://YOUR-APP.onrender.com` and click **Continue with Google**!

### Step 4: Install eliteZ on Android & Share from WhatsApp
1. Open `https://YOUR-APP.onrender.com` in **Android Chrome** and sign in.
2. Tap **Install** (or Chrome menu `⋮` → **Install app** / **Add to Home screen**).
3. Open **WhatsApp** → select any PDF, photo, video, audio, or document → **Share** → **eliteZ**.
4. eliteZ receives the file, uploads directly to your private Google Drive `eliteZ` folder, and it appears immediately on your laptop!

---

## Local Development

```bash
npm install
npm run typecheck
npm run build
npm start        # runs Express on http://localhost:3000 serving built dist/ + /api/*
```

Or run frontend + backend separately during development:

```bash
npm run dev:server   # compiles & starts Express API on http://localhost:3000
npm run dev          # starts Vite dev server on http://localhost:5173 (proxies /api -> 3000)
```

---

## License

Personal project — private use.
