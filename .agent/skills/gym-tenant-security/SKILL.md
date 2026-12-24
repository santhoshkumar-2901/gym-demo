---
name: gym-tenant-security
description: Multi-tenant gym_id isolation, RBAC, Argon2id, httpOnly CSRF-protected sessions, and rotating QR token rules.
---

# Gym Tenant Security & Auth

## 1. Tenant Isolation (`gym_id`)
- Every tenant-owned table (`users`, `plans`, `memberships`, `payments`, `attendance`, `follow_ups`, `notes`, `gym_settings`) MUST have `gym_id`.
- Never accept `gymId` from `req.body`, `req.query`, or `req.params` to override the session's `req.auth.gymId`.
- All Prisma queries in route handlers/services must include `gymId: req.auth.gymId` (enforced via scoped repository helpers).
- Prove isolation with automated tests: Gym A cannot read, list, update, or delete Gym B's members, plans, payments, attendance, or follow-ups.

## 2. RBAC Matrix
- `OWNER`: full access within `req.auth.gymId`.
- `TRAINER`: only `members` where `assignedTrainerId === req.auth.userId`, plus their `attendance` and `notes`. Must receive `403` on `/api/payments`, `/api/plans`, `/api/settings`, and unassigned members.
- `MEMBER`: only own profile, own `memberships`, own `attendance`, and `/api/checkin/qr`. Must receive `403` on staff routes.

## 3. Auth, Sessions & CSRF
- Hash passwords with `argon2` (Argon2id).
- Store opaque session IDs in DB (or signed session token) in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production).
- Protect all state-changing routes (`POST`, `PATCH`, `PUT`, `DELETE`) with CSRF token validation (double-submit cookie + `X-CSRF-Token` header, or `Origin` + CSRF token) and rate-limit `/api/auth/login`, `/api/demo-requests`, and `/api/checkin/scan`.

## 4. Rotating QR Check-in
- QR payload contains `{ gymId, issuedAt, nonce, sig }` signed with HMAC-SHA256 using server secret.
- Valid window: 45 seconds (configurable 30–60s). Reject expired or tampered tokens.
- Member must be authenticated; check-in records `memberId`, `gymId`, and `checkedInAt` (deduplicated per IST day or short cooldown).
