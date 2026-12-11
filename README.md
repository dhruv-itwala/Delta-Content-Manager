# Delta Content Manager

A streamlined visual content calendar and Instagram grid planner for individual creators and brand viewers, featuring **Google Sign-In with Admin Approval**, **real-time post creation with Google Drive media links**, **Brand Viewer email sharing**, and a **Clean Daylight Studio** interface across both the user workspace and admin portal.

---

## Architecture Overview

The repository is organized into three independent applications:

- **`Backend/`** - Node.js + Express + MongoDB (Mongoose) REST API with stateful JWT/refresh-token sessions, Google OAuth verification, RBAC/brand-viewer isolation, anti-SSRF Drive image proxy, and Render health endpoints (`/ping`, `/health`).
- **`Frontend/`** - React 19 + Vite + Zustand + `@dnd-kit` workspace featuring a side-by-side **Instagram Grid Preview** and **Multi-View Content Calendar** (Monthly, Weekly, Today), Brand Onboarding, Brand Settings, Local `.xlsx`/`.csv` Sheet Importer, and PNG/CSV/JSON Exports.
- **`Admin/`** - React + Vite administration portal for reviewing Google sign-in requests and approving, rejecting, suspending, or deleting user accounts in real time.

---

## Core Features

### 1. Google Sign-In & Admin Access Approval

- **Individual Users (`Frontend/`):** Users sign in with **Continue with Google** (`POST /api/auth/google`). New accounts enter `pending` status and display an **Access Request Pending** screen until approved.
- **Admin Approval Portal (`Admin/`):** Administrators sign in with email and password (`POST /api/admin/login`), filter users by status (`all`, `pending`, `approved`, `rejected`, `suspended`), and approve or manage access in real time (`GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `DELETE /api/admin/users/:id`).
- **Stateful Session Security:** 15-minute access JWTs backed by MongoDB `Session` records and 7-day rotating `HttpOnly` refresh cookies with token-family replay detection and login rate limiting.

### 2. Brand Workspaces & Brand Viewer Email (`brandEmail`)

- **Brand Onboarding & Settings:** Create and customize brand workspaces with name, `@handle`, tagline, bio, avatar, and optional reference Google Drive folder link.
- **Public Instagram Profile Auto-Fill:** Auto-populate brand name, bio, avatar, and stats from an Instagram URL or `@handle` (`POST /api/instagram/scrape-profile`).
- **Brand Viewer Sharing:** Each brand supports a **`brandEmail`**. Anyone signing in with Google using that brand's email automatically receives **read-only view access** to that brand's calendar, Instagram grid preview, and exports-without requiring manual team invitations.

### 3. Side-by-Side Content Planner & Instagram Grid Preview

- **Instagram 3-Column Grid Preview:**
  - Toggle between **Publishing Sequence** (`#1` to `#N`) and **Profile Preview** (newest first).
  - Drag-and-drop grid reordering (`@dnd-kit/sortable`) with interactive post preview modals.
- **Multi-View Content Calendar:**
  - Switch between **Monthly**, **Weekly**, and **Today** views.
  - Drag-and-drop rescheduling across calendar dates.
- **Real-Time Post Editor:**
  - Create and edit posts directly on the calendar with title, format (`single`, `carousel`, `reel`, etc.), caption, hashtags, scheduled date/time, status, and **Google Drive media links**.
  - Backend parses shareable Google Drive links (`POST /api/google/drive/parse-url`) and serves images safely through a socket-pinned anti-SSRF image proxy (`GET /api/google/proxy-image`).

### 4. Local Spreadsheet Import, Media Library, Activity Logs & Exports

- **Local Sheet Import:** Upload `.xlsx`, `.xls`, or `.csv` files directly into a brand's calendar without complex external Google Sheets API setup.
- **Media Library & Activity Logs:** Brand-scoped asset uploads (`POST /api/media/upload`, `/api/library`) and per-brand activity audit trails (`GET /api/activity`).
- **Exports & Backups:**
  - **Instagram Grid Mockup (PNG):** High-resolution 3-column feed export.
  - **Client Calendar Schedule (CSV):** Publishing dates, times, captions, hashtags, and statuses.
  - **Full Planning Data (JSON):** Machine-readable backup of the brand, plan, and scheduled posts.

---

## Backend API Endpoints

### Health & Uptime (Render-ready)

- `GET /ping` - Returns `pong` (`200 OK`)
- `GET /health` - Returns live service & MongoDB connection status (`200` connected, `503` disconnected)

### Authentication & Admin

- `POST /api/auth/google` - Verify Google credential/accessToken & create session
- `POST /api/auth/refresh` - Rotate refresh token
- `POST /api/auth/logout` - Revoke session & clear cookies
- `GET /api/auth/me` - Fetch current authenticated user
- `POST /api/admin/login` | `/api/admin/refresh` | `/api/admin/logout`
- `GET /api/admin/users` | `PATCH /api/admin/users/:id/status` | `DELETE /api/admin/users/:id`

### Brands, Content, Calendar & Media

- `GET /api/brands` | `POST /api/brands` | `GET /api/brands/:id` | `PATCH /api/brands/:id` | `DELETE /api/brands/:id`
- `GET /api/brands/:brandId/content` | `GET /api/brands/:brandId/calendars`
- `POST /api/content` | `PATCH /api/content/:id` | `DELETE /api/content/:id`
- `POST /api/calendars` | `GET /api/calendars/:calendarId/assignments`
- `GET /api/assignments` | `POST /api/assignments` | `PATCH /api/assignments/:id` | `DELETE /api/assignments/:id` | `POST /api/assignments/batch-reorder`
- `POST /api/google/drive/parse-url` | `GET /api/google/proxy-image`
- `POST /api/instagram/scrape-profile`
- `POST /api/media/upload` | `GET /api/library` | `POST /api/library` | `DELETE /api/library/:id`
- `GET /api/activity`

---

## Environment Configuration

Configure environment variables using the `.env.example` templates in each directory (never commit real `.env` files or secrets):

### `Backend/.env`

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173,http://localhost:5174
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/delta_content_manager
JWT_SECRET=<your-256-bit-base64-secret>
JWT_EXPIRES_IN=7d
GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
```

### `Frontend/.env`

```env
VITE_BACKEND_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
```

### `Admin/.env`

```env
VITE_BACKEND_URL=http://localhost:5000
```

---

## Running Locally & Building for Production

### Prerequisites

- Node.js v18+
- MongoDB Atlas (or local MongoDB)

### 1. Backend

```bash
cd Backend
npm install
npm run dev       # Development (nodemon)
npm start         # Production
```

### 2. Frontend (User Workspace)

```bash
cd Frontend
npm install
npm run dev       # http://localhost:5173
npm run build     # Production build -> Frontend/dist
```

### 3. Admin Portal

```bash
cd Admin
npm install
npm run dev       # http://localhost:5174
npm run build     # Production build -> Admin/dist
```

---

## Design Documentation

- Product truth & user workflows: [PRODUCT.md](./PRODUCT.md)
- Clean Daylight Studio tokens & UI rules: [DESIGN.md](./DESIGN.md)
