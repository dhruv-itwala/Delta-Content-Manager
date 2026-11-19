# Delta Content Manager - Multi-Brand Social Media Planning Platform

A collaborative workspace for planning, organizing, and visualizing social media content across multiple client brands, featuring a synchronized **Instagram Feed Planner**, **Content Calendar**, and **Production REST API**.

---

## 🏗️ Architecture & Completed Scope

### 1. Multi-Brand Workspace & Hierarchy

- **Organization Level**: Multi-client workspace support (`Aura Studio Agency`).
- **Brand Level**: Full brand isolation with custom avatars, handles, bios, and palettes:
  - _Little Lifters_ (`@littlelifters`) - Kids Movement & Strength Academy
  - _Lumina Skincare_ (`@luminaskin`) - Clean Dermatological Botanicals
  - _Apex Athletics_ (`@apexathletics`) - High Performance Activewear
- **Independent State**: Switching between brands instantly swaps deliverables, calendar assignments, and feed preview without data collision.

### 2. Dual Feed Preview (Instagram Planner)

- **Mode 1: Publishing Sequence**: Posts ordered in the sequence they are intended to be published (`#1` to `#N`).
- **Mode 2: Profile Preview**: Posts ordered chronologically newest first, mirroring live Instagram profile behavior.
- **Drag-and-Drop Feed Reordering**: Reorder grid tiles via `@dnd-kit/sortable` without silently altering publishing dates.
- **Realistic Profile Shell**: Follower stats, verified badges, bio text, and story highlights.

### 3. Synchronized Content Calendar

- **Monthly View**: Full month calendar with weekday headers, date drop zones, post badges with sequence markers (`#1`, `#2`), and quick `+` post triggers.
- **Weekly View**: Expanded 7-column layout with larger media previews, captions, timestamps, and status pills.
- **Today View**: Daily publication timeline with pending deliverables.
- **Cross-Panel Drag-and-Drop Engine**:
  - Drag from Unscheduled Deliverables Tray → Calendar date cell to schedule.
  - Drag from Calendar date cell → Another date cell to reschedule.
  - Return scheduled post to inventory with one click.

### 4. Unscheduled Deliverables Tray (Inventory)

- Collapsible side drawer with filter tabs (Reels, Carousels, Single Images) and real-time search.
- Draggable cards ready for calendar placement.

### 5. Post Editor & Live Mockup

- Full editor with real-time character & hashtag counters.
- Format selector (Reel, Carousel, Single Image), status controls (`draft`, `in-review`, `ready`, `scheduled`).
- Live Instagram mobile post mockup preview.

### 6. Multi-Tab Excel / Spreadsheet Importer

- **File & Source Support**: Import historic or existing client content plans from `.xlsx`, `.xls`, `.csv`, or attached Google Sheets.
- **Tab Structure**: Each tab corresponds to a `Month Year` (e.g. `January 2027`, `February 2027`).
- **Column Schema**:
  ```
  date | day | content type | Link (google drive link) | caption | Hashtags
  ```
- **Content Types Supported**: `Instagram Reel`, `Carousel Post (Multiple Slides)`, `Single Image Post`.
- **Google Drive Auto-Streamer**: Parses Google Drive links and converts them to high-speed streamable preview images in the grid and calendar cards.
- **One-Click Scheduling**: Automatically places posts on the exact calendar date cell and compiles the Instagram profile grid preview.

### 7. Per-Brand Spreadsheet & Storage Attachment

Every brand maintains its own independent workspace configuration:

- Brand Name
- Instagram Handle
- Theme Accent Color
- Tagline
- Brand Logo / Avatar URL
- Instagram Profile Bio
- **Google Drive Link**: Client-specific raw media assets folder.
- **Google Sheet Link**: Client-specific content spreadsheet attached to the brand.
- **Google Cloud API Key**: Client-specific API key (optional).
- **Import Sheet Header Action**: Displays a green status dot when a brand has an attached spreadsheet, allowing instant one-click imports.

### 8. Node.js + Express Backend REST API

- **Database & Schemas**: MongoDB + Mongoose (`Organization`, `User`, `Membership`, `Brand`, `ContentItem`, `CalendarPlan`, `CalendarAssignment`, `ActivityLog`).
- **Business Service Layer**:
  - `calendarService`: Atomic scheduling, rescheduling, re-indexed unassigning, and batch feed reordering.
  - `contentService`: Deliverable management and unscheduled asset filtering.
- **Security & RBAC**: JWT authentication with secure cookies, role hierarchy (`owner`, `admin`, `manager`, `designer`, `viewer`), and brand-level access restrictions.
- **Zod Validation**: Request payload schema enforcement on all mutation endpoints.
- **Media Engine**: Multer multipart upload with Cloudinary integration & local fallback.
- **API Endpoints**:
  - `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
  - `GET /api/brands`, `POST /api/brands`, `GET /api/brands/:brandId/content`, `GET /api/brands/:brandId/calendars`
  - `POST /api/content`, `PATCH /api/content/:id`, `DELETE /api/content/:id`
  - `POST /api/calendars`, `GET /api/calendars/:calendarId/assignments`
  - `POST /api/assignments`, `PATCH /api/assignments/:assignmentId`, `DELETE /api/assignments/:assignmentId`, `POST /api/assignments/batch-reorder`
  - `POST /api/media/upload`, `GET /api/activity`

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+)
- npm or pnpm
- MongoDB (optional for local database persistence)

### 1. Running the Backend Server

```bash
cd server
npm install
npm run dev
```

The server will run on `http://localhost:5000`.

To seed initial multi-brand demo data:

```bash
npm run seed
```

### 2. Running the Frontend Application

```bash
cd client
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.
