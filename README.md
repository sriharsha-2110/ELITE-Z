# elite<span style="color:#8B5CF6">Z</span> — Personal Cloud File Transfer Platform

> **Your Files. Your Devices. One Space.**

**eliteZ** is a private, single-user personal cloud file-transfer web application built to move attachments from **WhatsApp on Android** straight to your **laptop**, using **Google Drive** as the real storage backend and **Vercel Serverless Functions** for secure auth and API orchestration.

---

## Key Features

- **Real Google Drive Storage**: Automatically creates and manages a private `eliteZ` folder using the minimum-necessary `drive.file` OAuth scope. Zero database required.
- **Single-User Privacy**: Restricted via verified `ALLOWED_EMAIL` allowlist. Encrypted AES-256-GCM HTTP-only session cookies with automatic OAuth token refresh. No tokens are ever stored in `localStorage`.
- **Android PWA + WhatsApp Share Target**: Installable Progressive Web App with `share_target` support. Service Worker intercepts `POST /share-target`, buffers files safely in IndexedDB (even across login redirects and beyond Vercel's 4.5 MB body limit), and auto-uploads directly to Google Drive.
- **Large-File Resumable Uploads**: Direct browser-to-Google-Drive chunked resumable uploads (`5 MiB` chunks, `Content-Range` recovery, automatic retries with exponential backoff, real-time progress bar, cancel & retry).
- **Complete File Manager**: Search, 8 automatic MIME/extension categories with live counts, sort (newest, oldest, name, size), grid & list views, multi-select, bulk delete, authenticated streaming downloads, inline PDF/image/video/audio/text previews, and file details modal.
- **Application Storage Management**: Live calculation across all files in the `eliteZ` folder against a configurable 10 GB app limit (80% warning, upload block at limit), plus real Google Drive account quota display.
- **Hardened Security**: OAuth `state` + PKCE (`S256`), CSRF Origin/Referer + custom header verification, strict filename sanitization, Drive folder ownership validation on every file operation, rate limiting, and security headers in `vercel.json`.

---

## Project Structure

```text
ELITE-Z/
├── api/                        # Vercel Serverless Functions (Node.js + TypeScript)
│   ├── auth/                   # google.ts, callback.ts, logout.ts, session.ts
│   ├── files/                  # index.ts, [id].ts, [id]/download.ts
│   ├── upload/                 # session.ts (Drive resumable upload init)
│   ├── storage/                # index.ts (real Drive folder & quota stats)
│   ├── share/                  # index.ts (multipart/form-data fallback)
│   └── utils/                  # config, crypto, cookies, csrf, errors, auth, drive, validation
├── shared/
│   └── types/index.ts          # Shared types, categorization, constants
├── frontend/                   # React + Vite + TypeScript + Tailwind CSS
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
├── .env.example
├── package.json
├── tsconfig.json               # Frontend + shared typecheck
├── tsconfig.api.json           # Serverless API + shared typecheck
├── vercel.json
└── vite.config.ts
```

---

## API Routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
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
| `POST` | `/api/share` | Multipart fallback endpoint (up to 4 MB); large shares are handled via Service Worker + resumable upload |

---

## Complete Setup & Deployment Guide

### Step 1: Create a GitHub Repository

```bash
git init
git add .
git commit -m "Initial eliteZ platform"
git branch -M main
git remote add origin https://github.com/<your-username>/elitez.git
git push -u origin main
```

### Step 2: Enable Google Drive API in Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (e.g., `eliteZ-Personal-Cloud`).
3. Navigate to **APIs & Services → Library**.
4. Search for **Google Drive API** and click **Enable**.

### Step 3: Configure OAuth Consent Screen & Authorized Account

1. Go to **APIs & Services → OAuth consent screen**.
2. Choose **External** (or Internal for Workspace) and fill in:
   - App name: `eliteZ`
   - User support email: your Gmail address
   - Developer contact email: your Gmail address
3. Add scopes:
   - `openid`
   - `email`
   - `profile`
   - `https://www.googleapis.com/auth/drive.file`
4. Under **Test users**, add **your personal Gmail address** (the same one you will set as `ALLOWED_EMAIL`).
   - *Tip*: Keep the app in Testing mode for personal use, or publish it to avoid Google's 7-day refresh-token expiry for unverified Testing apps.

### Step 4: Create Google OAuth 2.0 Credentials

1. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
2. Application type: **Web application**.
3. Name: `eliteZ Web`.
4. **Authorized JavaScript origins**:
   - `http://localhost:3000`
   - `https://elitez.vercel.app` (replace with your actual Vercel URL)
5. **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback`
   - `https://elitez.vercel.app/api/auth/callback`
6. Save and copy your **Client ID** and **Client Secret**.

### Step 5: Generate `SESSION_SECRET`

Requires Node.js 20+:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 6: Configure Environment Variables

For local development, copy `.env.example` to `.env.local` and fill in your real values:

```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback
ALLOWED_EMAIL=you@gmail.com
SESSION_SECRET=<64-char-hex-secret>
APP_URL=http://localhost:3000
DRIVE_FOLDER_NAME=eliteZ
APP_STORAGE_LIMIT_BYTES=10737418240
MAX_FILE_SIZE_BYTES=2147483648
NODE_ENV=development
```

### Step 7: Local Development & Verification

```bash
npm install
npm run typecheck
npm run build
npx vercel dev
```

Open `http://localhost:3000`.

### Step 8: Connect GitHub to Vercel & Deploy

1. Go to [vercel.com/new](https://vercel.com/new) and import your `elitez` GitHub repo.
2. Vercel auto-detects `vercel.json`:
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Add all environment variables from `.env.example` in **Project Settings → Environment Variables**, using your production URL:
   - `GOOGLE_REDIRECT_URI=https://your-app.vercel.app/api/auth/callback`
   - `APP_URL=https://your-app.vercel.app`
   - `NODE_ENV=production`
4. Click **Deploy**.
5. Confirm your production domain matches the **Authorized redirect URI** and **Authorized JavaScript origin** in Google Cloud Console.

### Step 9: Install eliteZ on Android & Share from WhatsApp

1. Open your deployed `https://your-app.vercel.app` URL in **Android Chrome**.
2. Sign in with your authorized Google account.
3. Tap **Install** on the banner (or Chrome menu `⋮` → **Install app** / **Add to Home screen**).
4. Once installed as a PWA, open **WhatsApp** on your phone.
5. Select any PDF, image, video, audio, ZIP, or document → tap **Share** → select **eliteZ**.
6. eliteZ automatically receives the file, initiates a direct resumable upload to your private `eliteZ` Google Drive folder, shows progress, and lets you tap **Return to WhatsApp / Done**.
7. Open eliteZ on your laptop and download immediately!

> **Note**: iOS Safari and older Android browsers do not support Web Share Target for PWAs. Use the built-in **Mobile Upload** page (`/upload`) as a fast file-picker fallback.

---

## Verification & Testing Checklist

- **Authentication**:
  - Authorized Google email signs in and automatically creates the private `eliteZ` Drive folder.
  - Any other Google email is rejected with `unauthorized_email` and its token is revoked.
  - Expired access tokens refresh silently via the encrypted cookie's refresh token.
  - Logout clears the HTTP-only cookie and revokes access.
- **Uploads**:
  - Single & multiple uploads (PDF, JPG/PNG/WEBP, MP4/MOV, MP3, DOCX/XLSX/PPTX, ZIP/RAR).
  - Duplicate filenames are auto-suffixed (`report (1).pdf`).
  - Large files (> 5 MB / > 50 MB) upload directly to Google Drive via chunked resumable upload (bypassing Vercel body limits).
  - Network interruption triggers automatic retry using `Content-Range: bytes */total`.
  - Files exceeding `10 GB` app limit or available Drive quota are rejected before upload starts.
- **File Management**:
  - Real metadata appears in dashboard immediately after upload.
  - Search, category filtering, sorting, grid/list toggle, PDF/image/video/audio/text preview all function against real Drive files.
  - Downloads preserve exact filenames and binary contents.
  - Single and bulk delete permanently remove files from Google Drive and update storage usage.
- **Security**:
  - Private API endpoints return `401` when unauthenticated.
  - Requests for Drive file IDs outside the `eliteZ` folder return `403`.
  - Mutating requests with mismatched Origin/missing CSRF header return `403`.
  - Zero OAuth secrets or tokens exist in client bundle or `localStorage`.

---

## Notes on Browser CORS for Direct Resumable Uploads

When initiating a resumable upload session (`POST /api/upload/session`), eliteZ sends your browser's `Origin` header to Google Drive's resumable initiation endpoint. Google Drive echoes CORS headers for that exact origin on the returned session URL, enabling direct chunked `PUT` uploads from the browser without exposing OAuth tokens.

---

## License

Personal project — private use.
