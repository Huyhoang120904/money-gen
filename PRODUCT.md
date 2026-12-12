# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Video editors, localization creators, and solo operators working locally on Windows workstations (CPU or single NVIDIA 8 GB CUDA GPU) to translate, subtitle, and dub Chinese-language videos into Vietnamese across multiple projects.

## Product Purpose

Dubbing Studio (`Dubbing V2`) is a local-first studio workspace for organizing dubbing projects, managing source video media and speaker voice presets, saving reusable processing profiles (`sub`, `dub`, `both`), queuing reproducible jobs, and configuring local input/output directories and hardware acceleration.

## Positioning

Unlike cloud-hosted dubbing tools that upload source media off-device and overwrite edits on every run, Dubbing Studio runs 100% on local hardware with PostgreSQL persistence, immutable source media records, fingerprint-aware job snapshots, and revision-safe editing.

## Operating Context

- Desktop-first studio workspace (`1440px` primary, responsive down to mobile `375px`) used for extended editing and monitoring sessions.
- Backed by FastAPI + asyncpg + PostgreSQL 15+ (`dubbing` schema) and Vite + React + TanStack Query on loopback (`127.0.0.1`).
- Offline-capable local execution with Vietnamese UI copy (`lang="vi"`).

## Capabilities and Constraints

- Current workspace CRUD scope: Dashboard project management (create, search, filter active/archived, edit, archive/reopen with `ETag` optimistic concurrency), local input/output directory settings + input video scan, project-scoped Media management (manual or `input_dir` import), Processing Profiles (`sub`, `dub`, `both` with atomic project default), Media Speakers (`label` + `voice_id`), and Job queueing/cancellation (`queued` snapshot with `Idempotency-Key`).
- Hardware execution constraint: CPU (`cpu`) is active by default; `cuda_8gb` remains explicitly disabled with `GPU_UNAVAILABLE` until CUDA runtime integration ships in a later phase.
- Later pipeline phases (FFmpeg probe, Faster-Whisper ASR, local translation, VieNeu-TTS, timeline alignment, mixing/muxing, and Resource Monitoring `/system/resources`) are specified in `docs/FSR.md` and remain out of scope for the current build.

## Brand Commitments

- Brand mark: `design/logo-icon.svg` (frame play glyph in Indigo paired with three Cyan acoustic bars).
- Brand color identity: Obsidian dark-first studio surfaces (`#09090B` canvas, `#141418` elevated panels) with Indigo (`#4F46E5` / `#818CF8`) primary actions and Cyan (`#06B6D4` / `#22D3EE`) audio/telemetry accents, plus a full high-contrast Light Studio theme toggle (`#F4F4F6` canvas, `#FFFFFF` panels).
- Typography: `Be Vietnam Pro` for Vietnamese UI clarity and `JetBrains Mono` with tabular numerals for durations, timestamps, IDs, and technical metrics.

## Evidence on Hand

- Functional specification: `docs/FSR.md`
- Brand assets and reference kit: `design/logo-icon.svg`, `design/dubbing-studio.html`, `design/logo-preview.html`
- Showcase banners: `assets/banners/dubbing-studio/`
- Real API runtime: `/api/health`, `/api/projects`, `/api/settings`, `/api/settings/input/videos`, `/api/projects/{id}/media`, `/api/projects/{id}/profiles`, `/api/projects/{id}/media/{media_id}/speakers`, `/api/projects/{id}/jobs`, `/api/jobs/{id}`

## Product Principles

1. **Precision over ornament**: Controls communicate exact state, paths, and pipeline modes without decorative clutter.
2. **Local truth first**: Surface real backend health, directory permissions, hardware readiness, and persisted counts honestly.
3. **Zero-loss concurrency**: Prevent cross-project mix-ups, duplicate active jobs, or silent concurrent overwrites through explicit locks, ETags, and clear conflict recovery.
4. **Offline durability**: Bundle fonts, icons, and assets locally so the studio renders consistently without internet access.

## Accessibility & Inclusion

- WCAG 2.1 AA minimum contrast (`>= 4.5:1` normal text, `>= 3:1` large text & UI borders) in both Dark Studio and Light Studio themes.
- Full keyboard navigation (`Ctrl+B` sidebar collapse, `Ctrl+K` quick search, `Escape` dialog dismissal, focus trapping, and visible focus rings).
- Respect `prefers-reduced-motion: reduce` across waveform animations and transitions.
