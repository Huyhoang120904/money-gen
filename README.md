# Dubbing V2 — Studio Foundation

![Dubbing Studio Banner](assets/banners/dubbing-studio/sculptural-3d-acoustic-1500x500.png)

> Showcase variants: open [assets/banners/dubbing-studio/gallery.html](assets/banners/dubbing-studio/gallery.html) to compare all 3 art directions (`1500×500` & `1280×640`).

Dubbing V2 is a local Windows studio for organizing projects and preparing media pipelines to translate and dub Chinese video into Vietnamese. It features an Obsidian Dark / Light Studio UI (`Be Vietnam Pro` + `JetBrains Mono`), 3-layer design tokens, non-blocking `asyncpg` + `APScheduler` backend foundations, and persistent workspace CRUD operations.

## Local development on Windows

Install native PostgreSQL 15 or newer, Python 3.12, `uv`, and Bun 1.4. The API and Vite server run on loopback. PostgreSQL keeps project records. Source media and application settings stay under the local `data` directory.

1. Create the development database. Use the PostgreSQL SQL Shell or open PowerShell and run `createdb -U postgres dubbing_v2`. Enter the PostgreSQL administrator password when prompted.
2. Prepare and edit the backend environment file.

   ```powershell
   Copy-Item backend/.env.example backend/.env
   notepad backend/.env
   ```

   Set `DATABASE_URL` to `postgresql+asyncpg://postgres:<url-encoded-password>@127.0.0.1:5432/dubbing_v2`. Keep the local credentials in `backend/.env`, which Git ignores.
3. In the first PowerShell window, install Python dependencies, apply the migration, and start the API from the repository root.

   ```powershell
   cd backend
   uv sync
   uv run alembic upgrade head
   uv run uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

4. In a second PowerShell window, install frontend dependencies and start Vite from the repository root.

   ```powershell
   cd frontend
   bun install --frozen-lockfile
   bun run dev -- --host 127.0.0.1
   ```

5. Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The frontend calls the FastAPI backend directly at `http://127.0.0.1:8000/api` (configurable via `VITE_API_BASE_URL`, no Vite proxy) with CORS enabled on the backend. Settings are available at `/settings`. The default export directory is `<repository>/data/exports` and is created the first time settings are read.

To inspect or change the local database schema after updating the code, run `uv run alembic current` or `uv run alembic upgrade head` from `backend`. To run the automated checks, use `uv run pytest` from `backend` and `bun test` from `frontend`.

## Current milestone

Create, search, edit, archive, and reopen projects from the Dashboard (`/`), with direct workspace routing (`/projects/:projectId`), theme switching (Dark-first Obsidian + Light Studio), live `/api/health` telemetry, and Settings (`/settings`) with field-level validation and path-confined input video scanning (`GET /api/settings/input/videos`).

Inside each project workspace, users can manage **Media & Sources** (`MediaItem`), **Processing Profiles** (`ProcessingProfile`), **Speaker Registry** (`MediaSpeaker`), and **Job Queue Snapshots** (`Job` with `Idempotency-Key` and `409 ACTIVE_JOB_EXISTS` concurrency protection), backed by Alembic migration `0002_workspace_crud`, `UNSET` (`pydantic.MISSING`) `PATCH` semantics, `ETag`/`If-Match` optimistic locking, and `APScheduler` maintenance jobs.

Heavy FFmpeg / Whisper / translation / TTS worker execution stages remain planned for later phases in [docs/FSR.md](docs/FSR.md).
