---
name: Dubbing Studio
description: Local Windows acoustic precision studio UI for Chinese-to-Vietnamese dubbing pipelines
colors:
  studio-indigo: "#4f46e5"
  studio-indigo-glow: "#818cf8"
  electric-cyan: "#22d3ee"
  cyan-signal: "#06b6d4"
  obsidian-canvas: "#09090b"
  obsidian-sidebar: "#0f0f12"
  obsidian-card: "#141418"
  obsidian-raised: "#1c1c22"
  obsidian-border: "#27272f"
  obsidian-ink: "#f4f4f6"
  obsidian-muted: "#8e8ea0"
  light-canvas: "#f4f4f6"
  light-surface: "#ffffff"
  light-ink: "#111115"
  status-ok: "#34d399"
  status-warn: "#fbbf24"
  status-danger: "#e11d48"
typography:
  display:
    fontFamily: "\"Be Vietnam Pro\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "\"Be Vietnam Pro\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  title:
    fontFamily: "\"Be Vietnam Pro\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body:
    fontFamily: "\"Be Vietnam Pro\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "\"Be Vietnam Pro\", system-ui, -apple-system, \"Segoe UI\", sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  mono:
    fontFamily: "\"JetBrains Mono Variable\", ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0em"
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  xl: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.studio-indigo}"
    textColor: "{colors.light-surface}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "#5b53ee"
    textColor: "{colors.light-surface}"
  button-secondary:
    backgroundColor: "{colors.obsidian-raised}"
    textColor: "{colors.obsidian-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "32px"
  card-surface:
    backgroundColor: "{colors.obsidian-card}"
    textColor: "{colors.obsidian-ink}"
    rounded: "{rounded.lg}"
    padding: "20px"
  input-field:
    backgroundColor: "#111116"
    textColor: "{colors.obsidian-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "40px"
  badge-signal:
    backgroundColor: "#122933"
    textColor: "{colors.electric-cyan}"
    typography: "{typography.label}"
    rounded: "9999px"
    padding: "2px 10px"
---

# Design System: Dubbing Studio

## Overview

**Creative North Star: "The Obsidian Soundstage"**

Dubbing Studio is built for multi-hour desktop localization and acoustic engineering sessions on Windows. Rather than mimicking playful SaaS marketing cards or noisy neon audio toys, every surface borrows from mastered post-production mixing rooms: deep obsidian backdrops reduce eye strain while sharp indigo action controls and surgical cyan signal lines direct attention solely to active media, hardware targets, and pipeline state.

The interface is dark-first by default (`data-theme="dark"`) with an equally balanced Light Studio mode (`data-theme="light"`) for bright offices. Both modes share a three-layer CSS custom property architecture (`primitives.css` -> `semantic.css` -> `components.css`) and bundle `Be Vietnam Pro` plus `JetBrains Mono Variable` offline so Vietnamese diacritics, numeric counters, and Windows file paths render identically with zero network dependency.

**Key Characteristics:**
- Precision obsidian neutrality paired with restrained Studio Indigo (`#4f46e5`) and Electric Cyan (`#22d3ee`) telemetry signals
- Full Vietnamese diacritic clarity via `Be Vietnam Pro` UI typography and `JetBrains Mono Variable` tabular counters/paths
- Flat-at-rest hairline containers (`1px solid`) with floating elevation reserved exclusively for dialogs and toasts
- Single-viewport desktop shell combining a collapsible `256px` rail with a sticky `60px` breadcrumb/utility topbar

## Colors

The palette pairs near-black obsidian neutrals (`#09090b` to `#27272f`) with high-contrast ink (`#f4f4f6`), restricting chromatic saturation to interactive primary buttons and live operational indicators.

### Primary
- **Studio Indigo** (`#4f46e5`): Reserved for primary call-to-action buttons (`New Project`, form submit, active route accent bar, text selection background) and Light mode focus rings.
- **Studio Indigo Glow** (`#818cf8`): High-legibility dark-mode ring focus indicator, chart series 1, and interactive SVG brand emblem stroke.

### Secondary
- **Electric Cyan** (`#22d3ee`) & **Cyan Signal** (`#06b6d4`): Used selectively for acoustic waveform bars inside the brand mark, active runtime progress icons, media counters, and caret pulse. Never stretched across large surfaces.

### Neutral
- **Obsidian Canvas** (`#09090b`): Primary dark workspace viewport behind scrollable studio pages.
- **Obsidian Sidebar** (`#0f0f12`): Left navigation rail and structural chrome separation.
- **Obsidian Card** (`#141418`): Primary resting card surface for project cards, settings blocks, and queue rows.
- **Obsidian Raised** (`#1c1c22`) & **Obsidian Border** (`#27272f`): Elevated popover/secondary surface and `1px` crisp container borders.
- **Obsidian Ink** (`#f4f4f6`) & **Obsidian Muted** (`#8e8ea0`): Primary readable body/heading ink and subdued metadata ink.
- **Light Canvas** (`#f4f4f6`), **Light Surface** (`#ffffff`), & **Light Ink** (`#111115`): Inverted neutral studio surfaces when the user switches to Light mode.

### Semantic Status
- **Status OK** (`#34d399`), **Status Warn** (`#fbbf24`), & **Status Danger** (`#e11d48`): Strictly scoped to API/PostgreSQL health badges, job queue states, active project pills, and destructive error/validation borders.

### Named Rules
**The Signal-Not-Wallpaper Rule.** Studio Indigo and Electric Cyan never fill entire page sections or heavy gradient text headlines; accent saturation marks actionable controls and live telemetry so real pipeline warnings remain immediately legible.

## Typography

**Display Font:** `Be Vietnam Pro` (with `system-ui, -apple-system, "Segoe UI", sans-serif` fallback)
**Body Font:** `Be Vietnam Pro` (bundled `@fontsource/be-vietnam-pro` weights `400`, `500`, `600`, `700`)
**Label/Mono Font:** `JetBrains Mono Variable` (bundled `@fontsource-variable/jetbrains-mono` with `ui-monospace` fallback)

**Character:** Geometric yet humane Latin + Vietnamese letterforms with tall lowercase counters and open bowls so stacked diacritics (`ế`, `ộ`, `ử`) stay crisp down to `12px`, paired with sharp tabular monospace for Windows file paths and duration/revision telemetry.

### Hierarchy
- **Display** (`700`, `1.5rem` / `24px`, `1.25` line-height, `-0.02em` tracking): Workspace page headings and compact hero titles.
- **Headline** (`600`, `1.125rem` / `18px`, `1.35` line-height, `-0.015em` tracking): Section titles, settings group headers, and modal titles.
- **Title** (`600`, `1rem` / `16px`, `1.4` line-height, `-0.01em` tracking): Project card headings, media item titles, and tab titles.
- **Body** (`400`, `0.875rem` / `14px`, `1.55` line-height): Default prose, form descriptions, helper text, and table/list items (`65ch` comfortable reading width).
- **Label** (`500`, `0.75rem` / `12px`, `1.4` line-height): Navigation pills, status badges, timestamps, and metadata rows (`tabular-nums`).
- **Mono** (`500`, `0.8125rem` / `13px`, `1.45` line-height): Directory paths (`D:\media\input`), file byte sizes, revision tags, and shortcut hints (`Ctrl+K`, `Ctrl+B`).

### Named Rules
**The Tabular Telemetry Rule.** Every numeric count, progress percentage, timestamp, and file size uses `font-variant-numeric: tabular-nums` so streaming polling updates and job tables never jitter horizontally.

## Layout

Desktop views pair a fixed left rail (`256px` expanded, `72px` collapsed via `Ctrl+B`) with a main workspace column capped cleanly (`1200px` max content width) below a sticky `60px` translucent topbar showing route breadcrumbs, quick search focus (`Ctrl+K`), and theme switch. On viewports narrower than `768px` (`md`), the fixed rail transitions into a dismissible slide-over drawer triggered from the topbar menu button (`Escape` or backdrop click closes). Spacing follows a `4px` base grid (`4px`, `8px`, `16px`, `20px`, `24px`, `32px`), keeping project card grids in clean 1-to-3 column responsive tracks (`gap: 16px`).

## Elevation & Depth

Surfaces are intentionally flat and tactile at rest. Depth inside pages comes from tonal step shifts (`#09090b` canvas -> `#141418` card -> `#1c1c22` raised/popover) separated by `1px` solid borders rather than drop shadows. Ambient/structural drop shadows appear strictly on floating overlays (modal dialogs and transient notification toasts) above a dimmed backdrop (`rgba(5, 5, 9, 0.78)` in Dark mode).

### Shadow Vocabulary
- **Dialog Elevation** (`box-shadow: 0 24px 72px rgb(0 0 0 / 0.7)` dark, `0 24px 64px rgb(15 15 24 / 0.22)` light): Reserved exclusively for `@base-ui/react` modal dialogs.
- **Float Elevation** (`box-shadow: 0 12px 32px rgb(0 0 0 / 0.52)` dark, `0 10px 28px rgb(15 15 24 / 0.12)` light): Reserved for transient corner toast banners.

### Named Rules
**The Single Elevation Rule.** Every resting container declares at most one separation mechanism—either a `1px` border OR a tonal fill difference, never border + heavy shadow stacked together.

## Shapes

The studio uses disciplined rectangular softness tailored for developer-grade control density: small interactive badges and compact buttons use `6px` (`--p-radius-sm`), form inputs and standard buttons use `10px` (`--p-radius-md`), project and panel cards use `14px` (`--p-radius-lg`), and modal overlays use `16px` (`--p-radius-xl`). Live status pills are full-pill capsules (`9999px`) with a `6px` live indicator dot. The brand emblem pairs a crisp architectural playback frame with three vertical cyan audio-waveform bars.

## Components

### Buttons
- **Shape:** Gently rounded control corners (`10px` / `--radius` on `rounded-lg` Tailwind controls, compact height `32px` default / `36px` `lg` CTA) with subtle `1px` active press feedback (`translateY(1px)`).
- **Primary:** Solid Studio Indigo fill (`#4f46e5`) with pure white label (`#ffffff`), hovering to `#5b53ee` / 80% opacity with crisp focus ring (`2px` `#818cf8` outline + ring).
- **Secondary / Outline / Ghost:** Raised obsidian fill (`#1c1c22`) or hairline border (`#27272f`) for secondary actions (`Edit`, `Cancel`), muted hover wash (`#25252d`) for inline icon buttons, and tinted rose (`rgba(225, 29, 72, 0.1)`) for destructive triggers.

### Chips
- **Style:** Pill badges (`9999px` radius, `2px 10px` padding, `12px` medium weight) bounded by a matched `1px` border.
- **State:** Active/connected states use emerald surface (`#132a22`) + emerald border (`#214a3b`) + bright emerald ink (`#6ee7b7`) + status dot; degraded/warning uses amber (`#2e2313` / `#fcd34d`); queued/archived states fall back to neutral muted chrome.

### Cards / Containers
- **Corner Style:** Soft studio rectangle (`14px` / `rounded-xl`).
- **Background:** Obsidian Card (`#141418`) in Dark mode, Pure White (`#ffffff`) in Light mode.
- **Shadow Strategy:** None at rest; uses border color shift on hover (`#27272f` -> `#3b3b47`) for interactive cards.
- **Border:** `1px solid` hairline (`#27272f` dark, `#e2e2e8` light).
- **Internal Padding:** `20px` (`--studio-card-padding`) with subtle `1px` horizontal hairlines separating metadata telemetry strips.

### Inputs / Fields
- **Style:** Recessed surface inset (`#111116` dark, `#f8f8fb` light) bounded by a `1px` hairline border (`#27272f` dark, `#c8c8d4` light), `10px` radius, `40px` height (`min-height: 96px` for `<textarea>`), and `var(--studio-cyan-signal)` caret color.
- **Focus:** Smooth border highlight + outer ring glow (`--ring` at 40% alpha).
- **Error / Disabled:** Shifts border to rose (`aria-invalid="true"` -> `#e11d48`) paired with explicit field-level Vietnamese error guidance from API `fieldErrors`; disabled controls drop to `50%` opacity with `not-allowed` cursor.

### Navigation
- **Sidebar Rail:** Fixed `256px` expanded / `72px` icon-only rail (`#0f0f12`) housing active route links (Dashboard, dynamic active Project sub-tabs when inside `/projects/:id/*`, Settings), collapsible toggle (`Ctrl+B`), and a live `/api/health` card at the footer displaying real-time Backend + PostgreSQL status (`PostgreSQL Sẵn sàng`, `DB Mất kết nối`, or `API Ngoại tuyến`) with manual refresh button.
- **Topbar:** `60px` translucent frosted header (`backdrop-blur`) showing clickable breadcrumb trail, keyboard shortcut badge (`Ctrl+K`), and Light/Dark theme switch.

### Drawers, Full Pages & Motion
- **Slide-Over Drawers (`StudioDrawer`):** Compact forms (`Create/Edit Project`, `Add/Edit Media`, `Create/Edit Profile`, `Enqueue Job`) use a pinned-footer right slide-over drawer (`max-w-[480px]`, `240ms cubic-bezier(0.16, 1, 0.3, 1)` enter / `170ms cubic-bezier(0.4, 0, 1, 1)` fast exit on GPU `translate3d`) built on `@base-ui/react/dialog`.
- **Full-Page Escalation (`MediaSpeakersPage`):** Unbounded or filterable registries that can outgrow drawer width route to dedicated full pages (`/projects/:projectId/media/:mediaId/speakers`) with sticky action sidebars and breadcrumb navigation back to context.
- **Precision Studio Motion & Reduced Motion:** Active route pills (`StudioShell`), workspace tabs, filter switches, toast pop-in/out, Hero collapse/expand morph, and child-carried card hover lifts (`-1px`) run via shared `motion/react` tokens (`STUDIO_SPRING` without bounce). Ambient Hero waveforms animate only when visible in viewport and tab is active on hover or during live jobs; `@media (prefers-reduced-motion: reduce)` eliminates spatial transforms while retaining legible `120ms` opacity/border feedback.

## Do's and Don'ts

### Do:
- **Do** use semantic CSS variables (`var(--background)`, `var(--studio-surface-inset)`, `var(--studio-ok-ink)`) so both Dark and Light Studio themes remain synchronized.
- **Do** mark all metric counts, timestamps, and durations with `tabular-nums` (`font-variant-numeric: tabular-nums`) and format paths in `JetBrains Mono`.
- **Do** keep `prefers-reduced-motion: reduce` support on spinner/pulse animations and preserve `:focus-visible` outlines (`2px` `#818cf8`) on every interactive element.
- **Do** declare separation once per container (either a `1px` hairline border or a subtle background contrast step).

### Don't:
- **Don't** place uppercase micro-eyebrow labels ("kicker tags") above section headings or page titles.
- **Don't** apply gradient fills (`background-clip: text`) to typography or stack bright neon glows onto buttons and cards.
- **Don't** nest bordered cards inside other bordered cards inside workspace tabs or settings sections; use flat section hairlines or open whitespace instead.
- **Don't** combine heavy box shadows with `1px` borders on resting dashboard cards or panels.
