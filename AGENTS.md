<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repository Guidelines

## Project Overview

LabManage is a single-tenant web platform for the Robotics Laboratory at PENS (Politeknik Elektronika Negeri Surabaya). It unifies four operational concerns that the lab previously tracked by hand:

- **Inventory** (`inventaris`) — shared lab assets plus assets owned by a specific research group, with per-unit stock.
- **Loans** (`peminjaman`) — member requests for instruments, reviewed by the lab head.
- **Attendance** (`presensi`) — check-in/check-out timers accumulating weekly research hours.
- **Room booking** (`jadwal`) — reservation of competition arenas and workshop rooms.

Two user populations share the building and have different rules: **Tim Riset** (research teams with a mandatory 10-hour weekly target) and **UKM** (student organizations, no hour target). Three roles exist: `admin` (Kepala Lab), `anggota` (member), `advisor` (lecturer supervisor).

All user-facing copy, code comments, and documentation are written in **Bahasa Indonesia**. Keep that convention — new strings belong in Indonesian, matching the surrounding tone.

The app is deployed to Vercel; merging to `main` triggers the production deploy.

## Architecture & Data Flow

**Stack:** Next.js 16.4.3 App Router, React 19.3.0, TypeScript 5 (strict), Tailwind CSS v4 (CSS-first config), Radix UI primitives, Recharts, lucide-react icons, Supabase (PostgreSQL 15+ with Row Level Security).

**Provider stack.** `src/app/layout.tsx` stays a server component and renders `<AppProviders>` (`src/components/layout/app-providers.tsx`), which mounts the client providers in this order and hosts the overlays once:

```text
RootLayout (server)
└── AppProviders (client)   → /login bypasses everything below
    └── RoleProvider        → Supabase session + caller profile
        └── DataProvider    → items, loan requests, bookings, reports
            └── AttendanceProvider → check-in timer, weekly hour totals
                └── OverlayProvider → which sheet/dialog is open
                    ├── AppShell          (sidebar + header + <main>)
                    └── OverlayContainer  (all dialogs/sheets mounted once)
```

**Everything else is a client component.** Every route page (`src/app/**/page.tsx`) starts with `"use client"` and reads state from the contexts. There are no API route handlers (`route.ts`) and no `loading.tsx` / `error.tsx` / `not-found.tsx` files.

**Authentication.** Supabase Auth with email + password and cookie-based sessions. `src/proxy.ts` — Next 16's rename of `middleware.ts` — refreshes the session on every request and redirects unauthenticated traffic to `/login`; `/login` renders outside `AppProviders` so it needs no session. `RoleProvider` calls `auth.getUser()`, loads the caller's `profiles` row, and exposes `{ role, currentUser, signOut }`. There is no signup: accounts come from `scripts/seed-dummy.ts` or the Supabase dashboard. UI role gating remains cosmetic (e.g. `src/app/monitoring/page.tsx` renders `ErrorState` for `role === "anggota"`); the real enforcement boundary is PostgreSQL RLS.

**Mock-first, Supabase-overlay data flow.** `DataProvider` initializes each collection from the constants in `src/lib/mock-data.ts` (`MOCK_ITEMS`, `MOCK_LOAN_REQUESTS`, `MOCK_ROOM_BOOKINGS`, `MOCK_LAB_REPORTS`), then `refreshData()` runs once on mount and **replaces** a collection only when the Supabase query succeeds *and* returns at least one row. Any error is swallowed and the mock data stays visible, so an empty or unseeded database still renders a populated UI — but login itself requires a configured Supabase project. Mutations are optimistic local `setState`, then written to Supabase.

**Row mapping.** Database columns are snake_case and Indonesian; the domain types in `src/types/index.ts` are camelCase English. The mapping happens by hand inside `DataProvider.refreshData()`, e.g. `nama → name`, `kode → code`, `kategori → category`, `stok_total → totalStock`, `stok_tersedia → availableStock`, `lokasi → location`, `spesifikasi → specs`, `pemilik_kelompok_id → pemilikKelompokId`, `dapat_dipinjam_kelompok_lain → dapatDipinjamKelompokLain`. Joined group names arrive as `kelompok:pemilik_kelompok_id(nama)`.

**Overlay pattern.** `OverlayProvider` stores which overlay is open (`activeSheet: "loan" | "review" | null`, `activeDialog: "booking" | "report" | null`) plus the selected entity. `OverlayContainer` renders all four overlays unconditionally; each overlay reads the context itself and returns `null` when inactive, so overlays are never opened by prop from the caller. Role gating inside an overlay is a guard clause — `AddItemDialog` starts with `if (role !== "admin") return null;`.

**Database schema (source of truth = `supabase/migrations/`).** Tables: `kelompok`, `profiles`, `inventory_items`, `loan_requests`, `room_bookings`, `attendance_sessions`, `reports`. `room_bookings` carries a GiST exclusion constraint (`no_overlapping_room_bookings`) so double-booking a room is rejected by PostgreSQL, not by app code. Helper functions live in the non-exposed `labmanage` schema (`labmanage.current_role()`, `labmanage.current_profile()`); `public.tambah_stok_inventory(p_item_id, p_jumlah)` is a `SECURITY DEFINER` RPC that locks the row `FOR UPDATE`, bumps stock, and flips `habis → tersedia` (never touching `rusak`).

## Key Directories

| Path | Responsibility |
|---|---|
| `src/app/` | App Router routes: `/login`, `/` (role dashboard), `/inventaris`, `/jadwal`, `/kotak-masuk`, `/monitoring`; plus `layout.tsx` and `globals.css` |
| `src/proxy.ts` | Session refresh + auth redirect (Next 16 proxy, formerly middleware) |
| `src/app/globals.css` | Tailwind v4 entry (`@import "tailwindcss"`), `:root` tokens, `@theme inline` mapping, global scrollbar styling |
| `src/components/ui/` | Radix-based primitives: `button`, `card`, `dialog`, `sheet`, `tabs`, `input`, `textarea`, `avatar`, `badge`, `progress` |
| `src/components/common/` | Shared building blocks: `status-badge`, `banner`, `empty-state`, `error-state`, `loading-skeleton`, `styled-link` |
| `src/components/layout/` | `app-providers` (provider gate + `/login` bypass), `app-shell`, `header` (profile + logout), `sidebar` |
| `src/components/overlays/` | Modal/slide-over layer: `add-item-dialog`, `add-stock-dialog`, `loan-request-sheet`, `review-request-sheet`, `room-booking-dialog`, `report-dialog`, `overlay-container` |
| `src/components/widgets/` | Dashboard cards: attendance, schedule, inventory, my-loans, team-overview, admin-inbox, home-banner |
| `src/contexts/` | The four providers listed above — the only global state in the app |
| `src/lib/` | `utils.ts` (`cn`), `branding.ts` (`BRANDING`), `mock-data.ts`, `supabase/{client,server,admin}.ts` |
| `src/types/index.ts` | Domain types and union types (`UserRole`, `ItemStatus`, `RequestStatus`, `ItemCategory`, `KelompokType`) |
| `scripts/` | `seed-dummy.ts`, `test-rls.ts`, `test-inventory-admin.ts`, `check-mermaid.ts` |
| `supabase/migrations/` | Hand-written SQL applied through the Supabase SQL Editor |
| `docs/` | `PRD.md`, `USAGE.md`, `docs/assets/` (banner + screenshots) |

## Development Commands

```bash
npm install                 # required first — node_modules is not committed
npm run dev                 # next dev (Turbopack) on http://localhost:3000
npm run build               # production build
npm run start               # serve the production build
npm run lint                # eslint (flat config, eslint-config-next)
npm run lint:md             # markdownlint over all *.md
npm run check:mermaid       # validates mermaid block openers in all *.md
npm run check:links         # markdown-link-check on README.md
npx tsc --noEmit            # type check (not exposed as an npm script)
```

Database scripts (not aliased in `package.json`):

```bash
npx tsx scripts/seed-dummy.ts            # idempotent seed; skips if .env.local is absent
npx tsx scripts/test-rls.ts              # live RLS checks for EROS vs Roboholic isolation
npx tsx scripts/test-inventory-admin.ts  # live admin insert + atomic stock RPC checks
```

`tsx` is **not** a declared dependency — `npx` downloads it on demand. The scripts load `.env.local` through `dotenv` themselves.

Migrations are applied manually, in order, via the Supabase dashboard SQL Editor:

1. `supabase/migrations/20261027_fase2_group_based_schema.sql`
2. `supabase/migrations/20261027_fase3_admin_inventory_management.sql`

## Code Conventions & Common Patterns

**Formatting.** 2-space indent, double quotes, semicolons, trailing commas, ~80-column soft wrap. No Prettier or EditorConfig config is committed — match the surrounding file.

**Naming.** Files are kebab-case (`add-item-dialog.tsx`); components and exported symbols are PascalCase; hooks are `useXxx`; context files are `<name>-context.tsx` exporting `<Name>Provider` and `use<Name>`.

**Module style.**

- Components: **named exports** (`export function InventoryWidget()`). Default exports are reserved for route pages, where Next.js requires them.
- Context types live in the same file as the provider, named `<Name>ContextType`; the provider and hook are exported from that same module.
- Component prop interfaces are declared locally and named `<Component>Props` (`interface HeaderProps { onMenuToggle?: () => void }`); shared domain types go in `src/types/index.ts`.
- Type-only imports use `import type { ... }`.

**Client/server split.** Any file using hooks, state, or a context starts with `"use client"` on line 1. `src/app/layout.tsx` stays a server component and is the place to register a new provider.

**Imports.** React first, then third-party, then `@/...` path-alias groups (`@/*` → `./src/*`). Prefer the alias over relative paths across directories.

**Styling.** Tailwind utilities only — no CSS modules, no inline `style` props. The working palette is hardcoded utilities: `emerald` for primary actions, `slate` for surfaces and text, and `sky` / `amber` / `rose` / `purple` / `orange` for status tones. The CSS variables in `globals.css` exist but are rarely referenced directly; follow the existing utility-class style. Always merge class names through `cn()` from `@/lib/utils` (`twMerge(clsx(...))`) so caller overrides win.

**Design rules are contractual — see `DESIGN.md`.** Radius `rounded-lg` for containers/buttons/badges/inputs, `rounded-full` only for avatars and status pills. Cards are `bg-white` + `border-slate-200` + `shadow-sm`. **Never render underlined links** — use `StyledLink` or button-styled links. The Ocean Breeze banner gradient is `from-emerald-50 via-sky-50 to-teal-50` with `border-emerald-100/70`. Sheets slide from the right (`w-full sm:max-w-md md:max-w-lg`), dialogs use the `bg-slate-900/40 backdrop-blur-sm` overlay, and neither may trigger navigation or a reload.

**Status colors.** The palette for every status token is fixed by `DESIGN.md` §3 and implemented in `src/components/common/status-badge.tsx` (`StatusType` union + `getBadgeConfig()` switch). Never hand-roll status colors inline — render a `StatusBadge`.

**Strings.** Navigation labels and page titles come from `BRANDING` in `src/lib/branding.ts`; add new entries there rather than hardcoding them in the header, sidebar, or banner.

**Icons.** `lucide-react` only, sized with `h-4 w-4` / `h-5 w-5` and `stroke-[2]`.

**State management.** React Context + `useState` only — no Redux, Zustand, or React Query. New global state means a new provider in `src/contexts/` wired into `src/app/layout.tsx`; local UI state stays in the component.

**Async and error handling.** Context mutation methods are `async` and return a result object (`{ success: boolean; error?: string }`; `addLoanRequest` returns a plain `boolean`). Overlays keep `isLoading`, `errorMsg`, and `successMsg` in local state, validate inputs before calling the context, and render the message inline near the form. `handleSubmit` calls `e.preventDefault()` first. Catch blocks fall back silently to mock data — do not surface raw Supabase errors to users.

**Dependency injection.** Supabase access goes through the factory functions in `src/lib/supabase/`: `createClient()` for the browser (`client.ts`), `createClient()` for the server (`server.ts`), `createAdminClient()` for the service role (`admin.ts`). Never create a client at module scope. Note that `server.ts` and `admin.ts` currently have no callers — the app is browser-only, and the scripts build their own `@supabase/supabase-js` client with the service key.

**Database access.** Prefer the RPCs and RLS policies over ad-hoc writes. When adding a column or table, write a new timestamped SQL file in `supabase/migrations/` rather than editing an existing one.

## Important Files

| File | Why it matters |
|---|---|
| `src/app/layout.tsx` | Root layout: font (`DM_Sans` → `--font-dm-sans`), page metadata, Open Graph block, `<AppProviders>` |
| `src/app/globals.css` | Theme tokens; the only global stylesheet |
| `src/contexts/role-context.tsx` | `useRole()` → `{ role, currentUser, signOut }`; loads the Supabase session and the caller's profile |
| `src/components/layout/app-providers.tsx` | Mounts the provider tree; renders bare children on `/login` |
| `src/app/login/page.tsx` | Email/password form → `auth.signInWithPassword`, inline errors |
| `src/proxy.ts` | Refreshes the Supabase session and redirects unauthenticated requests to `/login` |
| `src/contexts/data-context.tsx` | `useData()` → collections plus all mutations; contains the DB→domain row mapping |
| `src/contexts/attendance-context.tsx` | `useAttendance()` → check-in timer, `weeklyAccumulatedHours` vs `weeklyTargetHours` |
| `src/contexts/overlay-context.tsx` | `useOverlay()` → `openLoanSheet`, `openReviewSheet`, `openBookingDialog`, `openReportDialog`, `closeAllOverlays` |
| `src/lib/branding.ts` | Central copy for app name, nav labels, page titles |
| `src/lib/mock-data.ts` | Seed data and demo identities (`MOCK_USERS_LIST`, `MOCK_ITEMS`, `MOCK_TEAM_MONITORING`, …) |
| `src/lib/utils.ts` | `cn()` class-name merger — used by every component |
| `src/types/index.ts` | All domain types; edit here when adding a field consumed by pages |
| `src/lib/supabase/client.ts` | Browser Supabase factory; reads `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| `next.config.ts` | `cacheComponents: true`, `partialPrefetching: true`, `devIndicators: false`, Turbopack `@tailwindcss/turbopack` CSS loader rule |
| `tsconfig.json` | `strict: true`, `@/*` path alias, `noEmit` |
| `eslint.config.mjs` | Flat config extending `eslint-config-next` core-web-vitals + typescript |
| `.markdownlint.json` | Markdown rules for the docs (HTML, long lines, MD041 relaxed) |
| `supabase/migrations/*.sql` | Schema, RLS policies, exclusion constraint, atomic stock RPC |
| `DESIGN.md` | Binding design system: typography, palette, status tokens, component rules |
| `README.md`, `docs/PRD.md`, `docs/USAGE.md` | Product scope, role matrix, and operational walkthrough |

## Runtime/Tooling Preferences

- **Node.js ≥ 20** (local toolchain: v26.13.1). **npm** is the package manager — `package-lock.json` is authoritative; use `npm ci` for reproducible installs.
- `node_modules/` is **not** committed and is absent from a fresh checkout; run `npm install` before any build, lint, or type check.
- **Environment variables** (create `.env.local` by hand — there is no `.env.example` in the repo, and `.env*` is gitignored):

  ```env
  NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sbp_your_anon_key
  SUPABASE_SECRET_KEY=sb_secret_your_service_role_key
  ```

  `src/lib/supabase/admin.ts` additionally accepts the legacy `SUPABASE_SERVICE_ROLE_KEY` fallback.
- **Next 16 caveat:** this is not the Next.js in most training data. Before touching route code, read the vendored guide in `node_modules/next/dist/docs/`. `cacheComponents` and `partialPrefetching` are enabled, and the Turbopack build loads CSS through `@tailwindcss/turbopack`.
- **Keep the `nextjs-agent-rules` block** at the top of this file — `next dev` regenerates it; deleting it from a diff only recreates the uncommitted change.
- **Git workflow:** Conventional Commits with Indonesian subjects (`feat:`, `fix:`, `docs:`, `chore:`), feature branches named `feat/*`, `docs/*`, `chore/*`, and pull requests targeting `main`.
- **Deploy:** merging to `main` deploys to Vercel production automatically; avoid merging unreviewed schema changes.

## Testing & QA

**There is no automated test runner.** `package.json` and `package-lock.json` contain no `vitest`, `jest`, `playwright`, `cypress`, or `@testing-library/*`; there is no CI workflow, no coverage tooling, and no pre-commit hook. Do not assume a test suite will catch a regression — verify with the checks below and by exercising the UI.

**Verification commands to run before handing work over:**

```bash
npx tsc --noEmit     # type check
npm run lint         # eslint
npm run build        # production build catches server/client boundary errors
npm run lint:md      # if any *.md changed (includes this file)
npm run check:mermaid # if a mermaid diagram was added
npm run check:links  # if README links changed
```

**Live-database checks** (`npx tsx scripts/test-rls.ts`, `npx tsx scripts/test-inventory-admin.ts`) sign in as the seeded accounts (`rina.robo@labmanage.test`, `dimas.eros@labmanage.test`, `password123`) and assert RLS isolation, admin-only writes, and the atomic stock RPC. They **exit 0 and print a skip notice** when `.env.local` is missing or contains placeholder values, and they print `✅` / `❌` lines **without setting a non-zero exit code** — read the output, do not rely on the exit status.

**Coverage expectations.** New UI behavior should at minimum be exercised in the browser at the affected route (`/`, `/inventaris`, `/jadwal`, `/kotak-masuk`, `/monitoring`) across the `admin`, `anggota`, and `advisor` roles, using the role switcher in the header. Any schema or RLS change must come with a new migration file and a matching check in `scripts/test-rls.ts` or `scripts/test-inventory-admin.ts`.
