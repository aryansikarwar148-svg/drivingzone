/**
 * Firestore Security Rules Verification Spec (Phase 0 TDD)
 * Validates the Dirty Dozen payloads against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Booking',
    collection: 'bookings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user-1', bookingRef: 'DZ-1001', isAdminApproved: true },
  },
  {
    id: 2,
    name: 'Identity Spoofing on Booking',
    collection: 'bookings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'victim-uid', bookingRef: 'DZ-1002' },
  },
  {
    id: 3,
    name: 'Unverified Admin Email Spoof',
    collection: 'vehicles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { name: 'Spoofed Car', email_verified: false },
  },
  {
    id: 4,
    name: 'PII Blanket Read on Bookings',
    collection: 'bookings',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unfiltered List Scrape on Enquiries',
    collection: 'enquiries',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path ID Poisoning',
    collection: 'bookings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: '../admin_' + 'x'.repeat(200) },
  },
  {
    id: 7,
    name: 'Client Timestamp Tampering',
    collection: 'bookings',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 8,
    name: 'Terminal State Reopen',
    collection: 'bookings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'Confirmed' },
  },
  {
    id: 9,
    name: 'Price & Refund Status Tampering',
    collection: 'bookings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { rentalAmount: 1, refundStatus: 'Refunded' },
  },
  {
    id: 10,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
  },
  {
    id: 11,
    name: 'Value Poisoning on Vehicle',
    collection: 'vehicles',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { dailyRate: 'free', name: 'A'.repeat(150) },
  },
  {
    id: 12,
    name: 'Orphaned Agreement Write',
    collection: 'agreements',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { bookingId: 'non-existent-booking-id' },
  },
];
