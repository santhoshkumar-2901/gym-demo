# AGENTS.md — Gym Win-Back App

## 1. Product Goal
**"See who's about to quit, bring them back, and see the rupees you recovered."**
Core loop: QR check-in -> app flags slipping/expiring/lapsed members -> owner/trainer sends a prefilled WhatsApp (`wa.me`) follow-up -> app records who came back and paid ("paid after follow-up").

## 2. Tech Stack
- **Language:** TypeScript (strict mode) across frontend, backend, and tests
- **Frontend:** React + Vite + Tailwind CSS
- **Backend:** Node.js + Express + Zod
- **Database:** PostgreSQL + Prisma ORM
- **Auth & Security:** Argon2id (`argon2`) password hashing, `httpOnly` + `SameSite=Lax` session cookies, CSRF token protection, HMAC-SHA256 rotating QR tokens (30–60s TTL)

## 3. Design Tokens & Visual Language
- `ink`: `#000000` (dark backgrounds, primary text on light)
- `red`: `#C8102E` (primary actions, key numbers, accents)
- `blood`: `#8E0B1F` (hover states, depth)
- `bone`: `#F4F2F0` (calm light dashboard backgrounds)
- `white`: `#FFFFFF` (cards, text on red/ink)
- `ash`: `#6E6A68` (secondary text on light)
- **Typography:** `Barlow Condensed` (800 weight) for headlines; `Barlow` for body/UI
- **Geometry:** Sharp `2px` corners (`rounded-[2px]`), no heavy card shadows, generous whitespace
- **Modes:** Landing & Login are loud and editorial (giant type behind cut-out athlete, B&W high-contrast photography, one hero effect). Dashboards are calm, scannable, and grid-aligned.
- **No fake stats or testimonials.** No emojis in UI; use crisp SVG icons.

## 4. Safety & Data Rules
1. **Multi-tenant `gym_id` isolation:** Every table except `gyms` and `demo_requests` carries `gym_id`. Every query and mutation MUST be scoped by `req.auth.gymId` from the verified session.
2. **RBAC:**
   - `OWNER`: full access to their gym's today's list, members, plans, payments, follow-ups, settings, and recovery totals.
   - `TRAINER`: sees ONLY assigned members, their attendance, and notes. ZERO access to payments, plans revenue, or unassigned members.
   - `MEMBER`: sees ONLY their own profile, streak, plan expiry, and QR check-in.
3. **Money & Timezone:** Store all money in integer **paise** (`100` paise = `₹1`). Use `Asia/Kolkata` (IST) for all day boundaries, streaks, and expiry calculations.
4. **Consent & Opt-out:** Track `whatsappOptIn` and `optOutAt` per member. Never generate a `wa.me` follow-up link for opted-out members.
5. **Attribution Honesty:** Label recovered revenue strictly as **"Paid after follow-up"** (timing correlation, not causal proof).

## 5. Engineering Workflow
- **Build one phase at a time** (Phase 0 -> Phase 7) and verify each phase before moving on.
- **Explain trade-offs briefly** when making architectural or schema choices.
- **Skills:** Use `.agent/skills/*` (`gym-brand-design`, `gym-tenant-security`, `gym-winback-rules`, `gym-qa-verification`) alongside global skills (`frontend-design`, `trailofbits-security`, `webapp-testing`).
