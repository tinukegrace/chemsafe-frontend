
# ChemSafe — Build Plan

A production-grade laboratory chemical inventory & hazard monitoring SaaS. Delivered in 4 phases so each screen is polished. Backend: Lovable Cloud (auth + Postgres + RLS). Frontend: TanStack Start, Tailwind v4, shadcn/ui, Lucide, Framer Motion. Fonts: Poppins (headings) + Inter (body). Palette: white/light-gray base, blue + teal primary, amber/red reserved for hazard.

Computer vision, OCR, ML, barcode decoding, and hazard classification are **stubbed** with realistic mock services behind clean interfaces so the CV/ML team can swap them in later without UI changes.

---

## Phase 1 — Foundations, Landing, Auth

**Design system**
- `src/styles.css`: tokens for background, surface, primary (blue), secondary (teal), hazard (amber), critical (red), muted, border, ring; radii, shadows, gradients. Full light + dark themes. All tokens semantic — no hardcoded colors in components.
- Google Fonts (Poppins + Inter) via `<link>` in `__root.tsx`.
- Root layout with `HeadContent`, theme provider (class-based dark), Sonner toaster, QueryClient wiring.
- Reusable primitives: `PageHeader`, `SectionHeading`, `StatCard`, `EmptyState`, `LoadingSkeleton`, `ConfirmDialog`, `DataTable`, `Badge` (hazard variants), `Chart` wrappers (recharts).

**Landing page (`/`)**
Sections: sticky glass nav (Home, Features, How It Works, About, FAQ, Contact, Login, Get Started) → Hero (headline, sub, dual CTA, lab/AI illustration) → Problem statement → Benefits → Feature cards grid (Inventory, OCR, Barcode, Hazard, Alerts, Reports) → How It Works (3-step) → Stats strip → Dashboard preview mockup → Testimonials → FAQ (accordion) → Contact CTA → Footer (nav, legal, socials). Framer Motion scroll reveals; skeleton on hydration.

**Auxiliary public routes** with proper `head()` per page: `/features`, `/how-it-works`, `/about`, `/faq`, `/contact`, `/privacy`, `/terms`.

**Enable Lovable Cloud** and configure email/password + Google auth.

**Auth surface** (public routes): `/auth` (Sign In + Sign Up tabs with role toggle: Administrator / Lab Staff), `/auth/forgot-password`, `/reset-password`, `/auth/verify-email`. Remember-me, validation via zod, professional split-screen layout.

**DB schema (migration)**
- `profiles(id→auth.users, full_name, avatar_url, phone, department, created_at, updated_at)` with trigger for auto-insert on signup.
- `app_role` enum + `user_roles(user_id, role)` and `has_role()` SECURITY DEFINER function (roles ONLY in this table).
- RLS on all tables; GRANTs to `authenticated` + `service_role` per policy scope.
- Managed `_authenticated` route gate (integration-provided).

## Phase 2 — Dashboards, Inventory, Chemical Detail

**Shell** — `_authenticated/route.tsx` layout: collapsible sidebar (Dashboard, Inventory, Register Chemical, OCR Upload, Barcode Scan, Hazards, Alerts, Reports, Users [admin], Settings), top bar with search, notifications popover, avatar menu, theme toggle. Breadcrumbs.

**Admin Dashboard** (`/dashboard`) — stat cards: Total, Active, Expired, Near Expiry, Low Stock, Hazard Alerts, OCR Scans (30d), Users. Charts: inventory by hazard class (donut), stock trend (line), alerts over time (bar). Recent activity feed, quick actions, recent alerts table.

**Staff Dashboard** (`/dashboard`, role-aware view) — quick actions (Register, Scan, Upload OCR), my assignments, alerts assigned to me, low-stock items in my lab.

**Inventory** (`/inventory`)
- DataTable with server-side search, filters (hazard class, GHS, status, location, expiry range), sort, pagination, column visibility, bulk actions (archive, export CSV), row menu (view, edit, archive, delete with confirm).
- Export CSV client-side; export PDF via a print-friendly view.

**Chemical detail** (`/inventory/$id`)
- Tabs: Overview, Hazards & GHS, Scan history, OCR history, Alerts, Audit log.
- Edit-in-place drawer for quick edits.

**Schema additions**
- `chemicals` (all fields per brief: name, cas_number, quantity, unit, location, expiry_date, hazard_class, ghs_category text[], min_stock, supplier jsonb, notes, status, created_by, timestamps)
- `chemical_audit_log` (chemical_id, actor_id, action, diff jsonb, at)
- RLS: staff read/write own-lab rows (based on `profiles.department`); admins full access via `has_role`. GRANTs included.
- Seed migration inserts ~30 realistic chemicals (acetone, methanol, H2SO4, NaOH, etc.) with proper CAS/GHS.

## Phase 3 — Registration, OCR, Barcode, Hazards, Alerts

**Manual registration** (`/inventory/new`) — multi-step wizard (Identity → Storage & Quantity → Hazards & GHS → Supplier & Notes → Review), progress bar, per-step zod validation, tooltips, helper text, autosave draft to localStorage.

**Barcode scan** (`/scan`) — camera preview via `getUserMedia`, framed reticle overlay, torch toggle (where supported), device picker, capture button. Mock service `barcodeService.decode()` returns realistic EAN/CAS after 800ms; result card with "Add to inventory" prefill link. Clear "mock provider" indicator swappable at one seam.

**OCR upload** (`/ocr`) — dropzone (react-dropzone), image preview, simulated processing progress, mock `ocrService.extract()` returns structured fields (name, CAS, hazard, supplier); editable extraction form; "Save as chemical" flow. History list stored in `ocr_scans` table.

**Hazards** (`/hazards`) — active hazard cards grouped by severity (Critical/High/Medium/Low) with color-coded borders (red/amber/blue/teal), timeline view, filters, per-hazard detail drawer showing affected chemicals + recommended actions.

**Alert Centre** (`/alerts`) — unified inbox (expiry, low stock, hazard, system), mark read/resolved/archive, bulk actions, historical search. Realtime updates via Supabase channel.

**Schema additions** — `barcode_scans`, `ocr_scans`, `hazard_alerts`, `notifications` tables + RLS + GRANTs. Postgres triggers on `chemicals` to auto-generate near-expiry and low-stock alerts.

## Phase 4 — Reports, Users, Settings, Profile

**Reports** (`/reports`) — 4 templates (Inventory, Hazard, Expiry, Low Stock). Filter panel, live preview, export CSV + print-to-PDF via dedicated print stylesheet.

**User management** (`/users`, admin only via `_admin` layout gate) — list, create user (invite email via Supabase Admin), edit profile/role, activate/deactivate, audit log viewer. Uses server fn with `requireSupabaseAuth` + role check + `supabaseAdmin` inside handler.

**Profile** (`/profile`) — personal info, avatar upload (Cloud Storage bucket `avatars`), password change, notification preferences.

**Settings** (`/settings`) — appearance (theme, density), notifications (email/in-app toggles per alert type), security (sessions, password), language (EN placeholder), system config (admin-only: alert thresholds, expiry lead time).

**Global polish pass** — 404/error boundaries per route with retry, page transitions, skeletons on every data view, empty states with illustrations, toast on every mutation, keyboard shortcuts (⌘K command palette for nav + search).

---

## Technical notes

- **Routing**: file-based under `src/routes/`. Public routes top-level with proper per-route `head()` (title, description, og). Authenticated routes under `src/routes/_authenticated/`. Admin-only under `_authenticated/_admin/`.
- **Data**: TanStack Query + `createServerFn` (`.middleware([requireSupabaseAuth])`) for all reads/writes. Loader primes cache with `ensureQueryData`; components use `useSuspenseQuery`. `defaultPreloadStaleTime: 0`.
- **Roles**: `user_roles` table + `has_role()` SECURITY DEFINER; router context exposes `hasRole('admin')` for UI gating; RLS enforces on server.
- **Mock service seams**: `src/services/ocr.ts`, `src/services/barcode.ts`, `src/services/hazardClassifier.ts` each export a single async function with typed input/output — swap implementation later, no UI changes.
- **Realtime**: Supabase channel subscription on `notifications` in top-bar bell.
- **Storage**: `avatars` (public) + `ocr-uploads` (private) buckets with RLS policies on `storage.objects`.
- **Accessibility**: semantic HTML, labelled inputs, focus rings, prefers-reduced-motion respected in Framer Motion.
- **Testing during build**: after each phase, verify build output, then Playwright screenshot the landing + one dashboard to confirm polish.

## Deliverables per phase

Each phase ends with: passing build, screenshots of key pages, updated nav wiring, and any new mock service documented in `README`.

## Not in scope (stubbed, ready to integrate)

Real OCR, real barcode decoding, real hazard ML, real email sending (uses Cloud default), real SSO beyond Google. All have typed service interfaces and mock returns.

---

**Next step after approval**: Phase 1 — enable Lovable Cloud, install shadcn primitives + framer-motion + recharts + react-dropzone + zod + react-hook-form, set up tokens/fonts, build landing + public routes + full auth flow, create DB migration for profiles + user_roles.
