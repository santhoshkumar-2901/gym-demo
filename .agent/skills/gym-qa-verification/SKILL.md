---
name: gym-qa-verification
description: End-to-end verification checklist for each phase: unit/integration tests, tenant isolation tests, browser desktop+mobile screenshots, and strict review.
---

# Gym QA & Verification

## 1. Automated Tests
- Run `npm test` (unit + integration tests) after every backend or rule change.
- Must include:
  - Tenant isolation tests (Gym A vs Gym B across all endpoints)
  - RBAC tests (Owner vs Trainer vs Member)
  - Win-back rule unit tests (Slipping, Expiring, Lapsed, Came Back, Paid after follow-up, IST boundary cases)
  - Rotating QR expiry & tamper tests

## 2. Browser & Visual Verification
- Verify every UI phase in a real browser (`browser` subagent or Playwright) at:
  - Desktop (`1440x900`)
  - Mobile (`390x844`)
- Check for:
  - Zero console errors and zero unexpected `4xx`/`5xx` network responses
  - Zero horizontal overflow (`scrollWidth <= innerWidth`)
  - Proper contrast, `44x44px` mobile touch targets, explicit empty/loading/error states
  - Production build (`npm run build`) passes cleanly
