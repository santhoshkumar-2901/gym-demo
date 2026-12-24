---
name: gym-winback-rules
description: Business logic for slipping, expiring, lapsed, came back, recovered money ("paid after follow-up"), IST timezone, and paise math.
---

# Gym Win-Back Rules

## 1. Timezone & Currency
- **Timezone:** `Asia/Kolkata` (IST, UTC+05:30). Convert all UTC timestamps to IST date strings (`YYYY-MM-DD`) when computing "today", streaks, days since last visit, and expiry windows.
- **Money:** Integer **paise** everywhere in DB and API (`amountPaise`). Format in UI as `₹X,XXX` (or `₹X,XXX.XX` when non-zero paise).

## 2. Configurable Gym Settings (with v1 defaults)
- `slippingNoVisitDays`: `7`
- `slippingVisitRatio`: `0.5` (under half of usual weekly visits over trailing 28 days, only evaluated if member has been active >= 14 days and had >= 2 baseline visits)
- `expiringWithinDays`: `7`
- `lapsedWithinDays`: `30`
- `cameBackWithinDays`: `7`
- `recoveryWindowDays`: `14`

## 3. Classification Rules
- **Slipping:** Has an active membership today (IST) AND (`daysSinceLastVisit >= slippingNoVisitDays` OR `last7DaysVisits < usualWeeklyVisits * slippingVisitRatio`).
- **Expiring:** Active membership ends between today (IST) and `today + expiringWithinDays`.
- **Lapsed:** No active membership today, and most recent membership ended within the last `lapsedWithinDays` days.
- **Came Back:** Member has a `follow_ups` record at `sentAt` and an `attendance` check-in within `[sentAt, sentAt + cameBackWithinDays]`.
- **Recovered Money ("Paid after follow-up"):** A `payments` record for the member within `[sentAt, sentAt + recoveryWindowDays]` after a `follow_ups` record. Always label as **"Paid after follow-up"**.

## 4. WhatsApp & Consent
- Only generate `https://wa.me/<e164phone>?text=<encoded>` when `member.whatsappOptIn === true` and `member.optOutAt === null`.
- Logging a follow-up records `(gymId, memberId, sentByUserId, reason, message, sentAt)`.
