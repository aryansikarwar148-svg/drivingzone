# DrivingZone Self Rental — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched Firestore paths are strictly denied (`allow read, write: if false`).
2. **PII Isolation**: `bookings`, `agreements`, and `enquiries` contain PII (mobile numbers, emails, driving licence numbers) and MUST NEVER allow blanket public or blanket signed-in reads. Every `get` and `list` MUST enforce `isAdmin()` or `resource.data.ownerId == request.auth.uid`.
3. **Catalog Separation**: Only non-PII `vehicles` and `availability` collections are publicly readable for fleet search and date filtering; writes are restricted to verified admins.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` are validated on create (`ownerId == request.auth.uid`, `createdAt == request.time`) and locked immutable on update.
5. **Terminal State Locking**: Once a booking reaches `Deposit refunded` or `Cancelled`, non-admin updates are permanently rejected.
6. **Verified Admin Gate**: Bootstrapped admin email checks strictly require `request.auth.token.email_verified == true`.
7. **Strict Key & Size Enforcement**: Every create enforces `hasAll` + `hasOnly`; every update enforces `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`; every string enforces `.size()` limits and path IDs enforce `isValidId()`.

## 2. The "Dirty Dozen" Payloads (All MUST Return PERMISSION_DENIED)
1. **Shadow Field Injection on Booking**: Create booking with extra field `isAdminApproved: true`.
2. **Identity Spoofing on Booking**: Create booking with `ownerId: "victim-uid"` different from `request.auth.uid`.
3. **Unverified Admin Email Spoof**: Attempt admin write with matching email but `email_verified: false`.
4. **PII Blanket Read**: Non-owner authenticated user calls `get` or `list` on `/bookings/{otherBookingId}`.
5. **Client-Delegated List Scrape**: Non-admin user calls unfiltered `list` on `/enquiries`.
6. **Path ID Poisoning**: Create document with 300-character ID or invalid characters (`../admin`).
7. **Client Timestamp Tampering**: Create booking with backdated `createdAt` instead of `request.time`.
8. **Terminal State Reopen**: Customer attempts to change a `Cancelled` booking back to `Confirmed`.
9. **State Shortcutting / Price Tampering**: Customer attempts to update `rentalAmount` or `status` to `Deposit refunded`.
10. **Self-Assigned Admin Escalation**: Authenticated user attempts to create `/admins/{ownUid}` with `role: "admin"`.
11. **Value Poisoning on Vehicle**: Admin or user attempts to set `dailyRate: "free"` or `name` exceeding 100 chars.
12. **Orphaned Agreement Write**: Create `/agreements/{id}` referencing a non-existent `bookingId`.
