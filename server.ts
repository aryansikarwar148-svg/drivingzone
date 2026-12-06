import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import dotenv from 'dotenv';
import {
  ALL_BOOKING_STATUSES,
  BRAND_NAME,
  CATEGORY_IMAGES,
  CITIES,
  DEFAULT_LOGO_URL,
} from './src/constants.ts';
import type {
  AvailabilityBlock,
  Booking,
  BookingStage,
  City,
  EnquiryStatus,
  FuelType,
  GearType,
  NotificationLog,
  OwnerEnquiry,
  RefundStatus,
  Vehicle,
  VehicleType,
} from './src/types.ts';
import {
  calculateRentalDays,
  datesOverlap,
  formatInr,
  formatNowIstTimestamp,
  getTodayIstDate,
} from './src/utils/ist.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'drivingzone-db.json');
const PRIVATE_UPLOAD_DIR = path.resolve(ROOT_DIR, 'private_uploads');
const BRAND_DIR = path.resolve(DATA_DIR, 'brand');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(BRAND_DIR, { recursive: true });

// Signing secret stays strictly in server memory when not provided in env
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface AdminCredentialStore {
  salt: string;
  hash: string;
  claimedAtIst: string;
}

interface StoredFileMeta {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedAtIst: string;
  purpose: 'licence' | 'id_proof';
  ownerMobile?: string;
}

interface DatabaseSchema {
  vehicles: Vehicle[];
  bookings: Booking[];
  enquiries: OwnerEnquiry[];
  notifications: NotificationLog[];
  files: Record<string, StoredFileMeta>;
  adminCredential: AdminCredentialStore | null;
  customLogoFilename: string | null;
}

const VALID_TYPES: VehicleType[] = ['Hatchback', 'Sedan', 'SUV', 'Bike', 'Scooter'];
const VALID_FUELS: FuelType[] = ['Petrol', 'Diesel', 'CNG', 'Electric'];
const VALID_GEARS: GearType[] = ['Manual', 'Automatic'];
const VALID_ENQUIRY_STATUSES: EnquiryStatus[] = ['New', 'Contacted', 'Approved', 'Closed'];
const VALID_REFUND_STATUSES: RefundStatus[] = ['Not Due', 'Pending', 'Initiated', 'Refunded'];
const ACTIVE_BOOKING_STATUSES: BookingStage[] = [
  'Enquiry received',
  'Confirmed',
  'Vehicle handed over',
];

function createSeedVehicles(): Vehicle[] {
  const now = formatNowIstTimestamp();
  return [
    {
      id: 'veh-gwl-swift',
      name: 'Maruti Suzuki Swift ZXi',
      type: 'Hatchback',
      city: 'Gwalior',
      seats: 5,
      fuel: 'Petrol',
      gear: 'Manual',
      dailyRate: 2000,
      deposit: 10000,
      registrationNumber: 'MP07 CA 4821',
      imageUrl: CATEGORY_IMAGES.Hatchback,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-gwl-creta',
      name: 'Hyundai Creta SX',
      type: 'SUV',
      city: 'Gwalior',
      seats: 5,
      fuel: 'Diesel',
      gear: 'Automatic',
      dailyRate: 3200,
      deposit: 15000,
      registrationNumber: 'MP07 CB 9104',
      imageUrl: CATEGORY_IMAGES.SUV,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-gwl-classic350',
      name: 'Royal Enfield Classic 350',
      type: 'Bike',
      city: 'Gwalior',
      seats: 2,
      fuel: 'Petrol',
      gear: 'Manual',
      dailyRate: 950,
      deposit: 2000,
      registrationNumber: 'MP07 MB 3312',
      imageUrl: CATEGORY_IMAGES.Bike,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-gwl-activa125',
      name: 'Honda Activa 125',
      type: 'Scooter',
      city: 'Gwalior',
      seats: 2,
      fuel: 'Petrol',
      gear: 'Automatic',
      dailyRate: 450,
      deposit: 1000,
      registrationNumber: 'MP07 SC 7740',
      imageUrl: CATEGORY_IMAGES.Scooter,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-ind-city',
      name: 'Honda City ZX',
      type: 'Sedan',
      city: 'Indore',
      seats: 5,
      fuel: 'Petrol',
      gear: 'Automatic',
      dailyRate: 2500,
      deposit: 12000,
      registrationNumber: 'MP09 DA 6618',
      imageUrl: CATEGORY_IMAGES.Sedan,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-ind-baleno',
      name: 'Maruti Suzuki Baleno Alpha',
      type: 'Hatchback',
      city: 'Indore',
      seats: 5,
      fuel: 'Petrol',
      gear: 'Automatic',
      dailyRate: 2200,
      deposit: 12000,
      registrationNumber: 'MP09 DC 2289',
      imageUrl: CATEGORY_IMAGES.Hatchback,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-ind-scorpio',
      name: 'Mahindra Scorpio-N Z6',
      type: 'SUV',
      city: 'Indore',
      seats: 7,
      fuel: 'Diesel',
      gear: 'Manual',
      dailyRate: 5500,
      deposit: 15000,
      registrationNumber: 'MP09 SU 5501',
      imageUrl: CATEGORY_IMAGES.SUV,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-ind-jupiter',
      name: 'TVS Jupiter 125',
      type: 'Scooter',
      city: 'Indore',
      seats: 2,
      fuel: 'Petrol',
      gear: 'Automatic',
      dailyRate: 450,
      deposit: 1000,
      registrationNumber: 'MP09 SC 1942',
      imageUrl: CATEGORY_IMAGES.Scooter,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-agr-dzire',
      name: 'Maruti Suzuki Dzire VXi',
      type: 'Sedan',
      city: 'Agra',
      seats: 5,
      fuel: 'CNG',
      gear: 'Manual',
      dailyRate: 2200,
      deposit: 10000,
      registrationNumber: 'UP80 FD 8824',
      imageUrl: CATEGORY_IMAGES.Sedan,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-agr-hunter',
      name: 'Royal Enfield Hunter 350',
      type: 'Bike',
      city: 'Agra',
      seats: 2,
      fuel: 'Petrol',
      gear: 'Manual',
      dailyRate: 900,
      deposit: 2000,
      registrationNumber: 'UP80 BK 4093',
      imageUrl: CATEGORY_IMAGES.Bike,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-agr-venue',
      name: 'Hyundai Venue SX',
      type: 'SUV',
      city: 'Agra',
      seats: 5,
      fuel: 'Petrol',
      gear: 'Manual',
      dailyRate: 2800,
      deposit: 10000,
      registrationNumber: 'UP80 EV 6120',
      imageUrl: CATEGORY_IMAGES.SUV,
      active: true,
      updatedAt: now,
    },
    {
      id: 'veh-agr-activa6g',
      name: 'Honda Activa 6G',
      type: 'Scooter',
      city: 'Agra',
      seats: 2,
      fuel: 'Petrol',
      gear: 'Automatic',
      dailyRate: 400,
      deposit: 1000,
      registrationNumber: 'UP80 SC 5109',
      imageUrl: CATEGORY_IMAGES.Scooter,
      active: true,
      updatedAt: now,
    },
  ];
}

function loadDb(): DatabaseSchema {
  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<DatabaseSchema>;
      return {
        vehicles: Array.isArray(parsed.vehicles) && parsed.vehicles.length > 0 ? parsed.vehicles : createSeedVehicles(),
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
        enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {},
        adminCredential: parsed.adminCredential ?? null,
        customLogoFilename: parsed.customLogoFilename ?? null,
      };
    } catch {
      // Fall through to clean init
    }
  }
  const initial: DatabaseSchema = {
    vehicles: createSeedVehicles(),
    bookings: [],
    enquiries: [],
    notifications: [],
    files: {},
    adminCredential: null,
    customLogoFilename: null,
  };
  saveDb(initial);
  return initial;
}

function saveDb(dbData: DatabaseSchema): void {
  const tempPath = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(dbData, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_FILE);
}

const store: DatabaseSchema = loadDb();

// --- Cryptographic Helpers ---
function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

interface TokenPayload {
  role: 'admin' | 'customer';
  mobile?: string;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (payload.role !== 'admin' && payload.role !== 'customer') return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

interface AuthedRequest extends Request {
  session?: TokenPayload;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    res.status(403).json({ error: 'Invalid or expired admin session.' });
    return;
  }
  req.session = payload;
  next();
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please verify your mobile OTP to continue.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'customer' || !payload.mobile) {
    res.status(403).json({ error: 'Invalid or expired customer session.' });
    return;
  }
  req.session = payload;
  next();
}

// --- In-memory OTP & Payment Order Stores ---
interface OtpRecord {
  otpHash: string;
  expiresAt: number;
  attempts: number;
  requestedCount: number;
  windowStart: number;
}

const otpStore = new Map<string, OtpRecord>();

interface PendingPaymentOrder {
  orderId: string;
  vehicleId: string;
  pickupDate: string;
  returnDate: string;
  amountInr: number;
  mode: 'razorpay' | 'sandbox';
  createdAt: number;
}

const pendingOrders = new Map<string, PendingPaymentOrder>();

// --- Validation Helpers ---
function isValidMobile(val: unknown): val is string {
  return typeof val === 'string' && /^[6-9]\d{9}$/.test(val.trim());
}

function isValidEmail(val: unknown): val is string {
  return typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim()) && val.length <= 160;
}

function isValidDateStr(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function isValidCity(val: unknown): val is City {
  return typeof val === 'string' && CITIES.includes(val as City);
}

function isValidIdParam(val: unknown): val is string {
  return typeof val === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(val);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function hasOverlappingActiveBooking(
  vehicleId: string,
  pickupDate: string,
  returnDate: string,
  excludeBookingId?: string,
): boolean {
  return store.bookings.some(
    (b) =>
      b.vehicleId === vehicleId &&
      b.id !== excludeBookingId &&
      ACTIVE_BOOKING_STATUSES.includes(b.status) &&
      datesOverlap(pickupDate, returnDate, b.pickupDate, b.returnDate),
  );
}

// --- WhatsApp / SMS Notification Dispatcher ---
async function dispatchNotification(params: {
  recipientRole: 'Customer' | 'Owner';
  recipientMobile: string;
  event: string;
  bookingRef?: string;
  message: string;
}): Promise<NotificationLog> {
  const digits = params.recipientMobile.replace(/\D/g, '');
  const e164 = digits.length === 10 ? `91${digits}` : digits;
  const whatsappUrl = `https://wa.me/${e164}?text=${encodeURIComponent(params.message)}`;

  let deliveryMode: 'Live Provider' | 'Queued (Configure Secrets)' = 'Queued (Configure Secrets)';
  let channel: 'WhatsApp' | 'SMS' = 'WhatsApp';

  const waToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const msg91Key = process.env.MSG91_AUTH_KEY?.trim();

  if (waToken && waPhoneId) {
    try {
      const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: e164,
          type: 'text',
          text: { body: params.message },
        }),
      });
      if (resp.ok) {
        deliveryMode = 'Live Provider';
        channel = 'WhatsApp';
      }
    } catch {
      // Keep queued record if external API fails
    }
  } else if (msg91Key) {
    channel = 'SMS';
    try {
      const resp = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: msg91Key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: process.env.MSG91_TEMPLATE_ID || '',
          recipients: [{ mobiles: e164, message: params.message }],
        }),
      });
      if (resp.ok) {
        deliveryMode = 'Live Provider';
      }
    } catch {
      // Keep queued record
    }
  }

  const logEntry: NotificationLog = {
    id: `ntf_${crypto.randomUUID().slice(0, 12)}`,
    channel,
    recipientRole: params.recipientRole,
    recipientMobile: params.recipientMobile,
    event: params.event,
    bookingRef: params.bookingRef,
    message: params.message,
    deliveryMode,
    whatsappUrl,
    createdAtIst: formatNowIstTimestamp(),
  };

  store.notifications.unshift(logEntry);
  if (store.notifications.length > 200) {
    store.notifications = store.notifications.slice(0, 200);
  }
  saveDb(store);
  return logEntry;
}

async function notifyBookingEvent(booking: Booking, eventLabel: string): Promise<void> {
  const ownerMobile = (process.env.OWNER_WHATSAPP_NUMBER || '919826000000').replace(/\D/g, '');
  const customerMsg =
    `${BRAND_NAME} (${booking.bookingRef}): ${eventLabel}. ` +
    `Vehicle: ${booking.vehicleName} (${booking.city}), ${booking.pickupDate} to ${booking.returnDate} IST. ` +
    `Status: ${booking.status}. Rent: ${formatInr(booking.rentalAmount)}, Deposit: ${formatInr(booking.depositAmount)}.`;

  const ownerMsg =
    `[${BRAND_NAME} Alert] ${eventLabel} — Ref ${booking.bookingRef}. ` +
    `Customer: ${booking.customerName} (${booking.customerMobile}), DL: ${booking.drivingLicenceNumber}. ` +
    `Vehicle: ${booking.vehicleName} (${booking.city}), ${booking.pickupDate} to ${booking.returnDate}. ` +
    `Status: ${booking.status}, Total: ${formatInr(booking.totalAmount)}.`;

  await Promise.all([
    dispatchNotification({
      recipientRole: 'Customer',
      recipientMobile: booking.customerMobile,
      event: eventLabel,
      bookingRef: booking.bookingRef,
      message: customerMsg,
    }),
    dispatchNotification({
      recipientRole: 'Owner',
      recipientMobile: ownerMobile,
      event: eventLabel,
      bookingRef: booking.bookingRef,
      message: ownerMsg,
    }),
  ]);
}

// --- Multer Upload Configuration (Private KYC & Brand Logo) ---
const ALLOWED_KYC_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const ALLOWED_LOGO_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function validateMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (mimeType === 'application/pdf') {
    return buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

// --- Express App Setup ---
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Brand Logo Route ---
  app.get('/api/brand/logo', (_req, res) => {
    if (store.customLogoFilename) {
      const resolved = path.resolve(BRAND_DIR, store.customLogoFilename);
      if (resolved.startsWith(BRAND_DIR + path.sep) && fs.existsSync(resolved)) {
        res.sendFile(resolved);
        return;
      }
    }
    res.json({ logoUrl: DEFAULT_LOGO_URL, isCustom: false });
  });

  app.get('/api/brand/config', (_req, res) => {
    const hasCustomLogo = Boolean(
      store.customLogoFilename &&
        path.resolve(BRAND_DIR, store.customLogoFilename).startsWith(BRAND_DIR + path.sep) &&
        fs.existsSync(path.resolve(BRAND_DIR, store.customLogoFilename)),
    );
    res.json({
      logoUrl: hasCustomLogo ? `/api/brand/logo?v=${encodeURIComponent(store.customLogoFilename!)}` : DEFAULT_LOGO_URL,
      hasRazorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      todayIst: getTodayIstDate(),
    });
  });

  // --- Public Fleet & Availability Search ---
  app.get('/api/vehicles', (req, res) => {
    const cityParam = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const typeParam = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const pickupDate = typeof req.query.pickupDate === 'string' ? req.query.pickupDate.trim() : '';
    const returnDate = typeof req.query.returnDate === 'string' ? req.query.returnDate.trim() : '';

    let list = store.vehicles.filter((v) => v.active);

    if (cityParam && cityParam !== 'All' && isValidCity(cityParam)) {
      list = list.filter((v) => v.city === cityParam);
    }

    if (typeParam && typeParam !== 'All' && VALID_TYPES.includes(typeParam as VehicleType)) {
      list = list.filter((v) => v.type === typeParam);
    }

    const filterByDates = isValidDateStr(pickupDate) && isValidDateStr(returnDate) && returnDate >= pickupDate;

    const vehiclesWithAvailability = list.map((v) => ({
      ...v,
      isAvailableForDates: filterByDates ? !hasOverlappingActiveBooking(v.id, pickupDate, returnDate) : true,
    }));

    const availabilityBlocks: AvailabilityBlock[] = store.bookings
      .filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status))
      .map((b) => ({
        vehicleId: b.vehicleId,
        pickupDate: b.pickupDate,
        returnDate: b.returnDate,
        bookingRef: b.bookingRef,
      }));

    res.json({
      vehicles: vehiclesWithAvailability,
      availabilityBlocks,
      todayIst: getTodayIstDate(),
    });
  });

  // --- Private Licence & ID Upload ---
  app.post('/api/uploads/kyc', uploadMiddleware.single('file'), (req, res) => {
    const file = req.file;
    const purpose = req.body?.purpose === 'id_proof' ? 'id_proof' : 'licence';
    const ownerMobile = isValidMobile(req.body?.mobile) ? String(req.body.mobile).trim() : undefined;

    if (!file) {
      res.status(400).json({ error: 'Please select a file to upload.' });
      return;
    }

    const ext = ALLOWED_KYC_MIMES[file.mimetype];
    if (!ext || !validateMagicBytes(file.buffer, file.mimetype)) {
      res.status(400).json({ error: 'Only valid JPG, PNG, WebP, or PDF documents up to 5 MB are accepted.' });
      return;
    }

    const fileId = `kyc_${crypto.randomUUID().replace(/-/g, '')}`;
    const diskFilename = `${fileId}${ext}`;
    const targetPath = path.resolve(PRIVATE_UPLOAD_DIR, diskFilename);
    if (!targetPath.startsWith(PRIVATE_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(targetPath, file.buffer, { mode: 0o600 });

    const meta: StoredFileMeta = {
      id: fileId,
      filename: diskFilename,
      originalName: sanitizeText(file.originalname || `${purpose}${ext}`, 100),
      mimeType: file.mimetype,
      size: file.size,
      uploadedAtIst: formatNowIstTimestamp(),
      purpose,
      ownerMobile,
    };

    store.files[fileId] = meta;
    saveDb(store);

    res.status(201).json({
      fileId: meta.id,
      originalName: meta.originalName,
      size: meta.size,
      uploadedAtIst: meta.uploadedAtIst,
    });
  });

  // --- Indian Payment Gateway (Razorpay Order + Verification) ---
  app.post('/api/payments/create-order', async (req, res) => {
    const vehicleId = sanitizeText(req.body?.vehicleId, 128);
    const pickupDate = sanitizeText(req.body?.pickupDate, 10);
    const returnDate = sanitizeText(req.body?.returnDate, 10);

    if (!isValidIdParam(vehicleId) || !isValidDateStr(pickupDate) || !isValidDateStr(returnDate)) {
      res.status(400).json({ error: 'Valid vehicle and IST pickup/return dates are required.' });
      return;
    }

    const todayIst = getTodayIstDate();
    if (pickupDate < todayIst || returnDate < pickupDate) {
      res.status(400).json({ error: 'Pickup date cannot be in the past (IST) and return date must be on or after pickup date.' });
      return;
    }

    const vehicle = store.vehicles.find((v) => v.id === vehicleId && v.active);
    if (!vehicle) {
      res.status(404).json({ error: 'Selected vehicle is unavailable.' });
      return;
    }

    if (hasOverlappingActiveBooking(vehicle.id, pickupDate, returnDate)) {
      res.status(409).json({
        error: 'This vehicle is already booked for the selected dates. Please choose different dates or another vehicle.',
      });
      return;
    }

    const days = calculateRentalDays(pickupDate, returnDate);
    const rentalAmount = vehicle.dailyRate * days;
    const totalAmount = rentalAmount + vehicle.deposit;
    const amountPaise = totalAmount * 100;

    const rzpKeyId = process.env.RAZORPAY_KEY_ID?.trim();
    const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (rzpKeyId && rzpKeySecret) {
      try {
        const authHeader = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
        const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: `DZ_${Date.now()}`,
            notes: {
              vehicleId: vehicle.id,
              city: vehicle.city,
              pickupDate,
              returnDate,
            },
          }),
        });

        if (!rzpResp.ok) {
          res.status(502).json({ error: 'Could not initialize Razorpay payment order. Please try again.' });
          return;
        }

        const rzpOrder = (await rzpResp.json()) as { id: string; amount: number; currency: string };
        pendingOrders.set(rzpOrder.id, {
          orderId: rzpOrder.id,
          vehicleId: vehicle.id,
          pickupDate,
          returnDate,
          amountInr: totalAmount,
          mode: 'razorpay',
          createdAt: Date.now(),
        });

        res.json({
          mode: 'razorpay',
          keyId: rzpKeyId,
          orderId: rzpOrder.id,
          amountPaise: rzpOrder.amount,
          amountInr: totalAmount,
          currency: 'INR',
        });
        return;
      } catch {
        res.status(502).json({ error: 'Payment gateway unreachable. Please try again or pay at pickup.' });
        return;
      }
    }

    // Sandbox order mode when Razorpay secrets are not yet configured
    const sandboxOrderId = `order_dz_${crypto.randomBytes(6).toString('hex')}`;
    pendingOrders.set(sandboxOrderId, {
      orderId: sandboxOrderId,
      vehicleId: vehicle.id,
      pickupDate,
      returnDate,
      amountInr: totalAmount,
      mode: 'sandbox',
      createdAt: Date.now(),
    });

    res.json({
      mode: 'sandbox',
      orderId: sandboxOrderId,
      amountPaise,
      amountInr: totalAmount,
      currency: 'INR',
    });
  });

  // --- Create Booking + Signed Rental Agreement ---
  app.post('/api/bookings', async (req, res) => {
    const body = req.body ?? {};
    const vehicleId = sanitizeText(body.vehicleId, 128);
    const customerName = sanitizeText(body.customerName, 100);
    const customerMobile = sanitizeText(body.customerMobile, 10);
    const customerEmail = sanitizeText(body.customerEmail, 160);
    const city = sanitizeText(body.city, 30);
    const pickupDate = sanitizeText(body.pickupDate, 10);
    const returnDate = sanitizeText(body.returnDate, 10);
    const drivingLicenceNumber = sanitizeText(body.drivingLicenceNumber, 30).toUpperCase();
    const acceptedTerms = body.acceptedTerms === true;
    const signatureDataUrl = typeof body.signatureDataUrl === 'string' ? body.signatureDataUrl : '';
    const kycLicenceFileId = isValidIdParam(body.kycLicenceFileId) ? body.kycLicenceFileId : undefined;
    const kycIdFileId = isValidIdParam(body.kycIdFileId) ? body.kycIdFileId : undefined;
    const paymentMode = body.paymentMode === 'online' ? 'online' : 'pickup';
    const paymentOrderId = sanitizeText(body.paymentOrderId, 100);
    const razorpayPaymentId = sanitizeText(body.razorpayPaymentId, 100);
    const razorpaySignature = sanitizeText(body.razorpaySignature, 200);

    if (!isValidIdParam(vehicleId)) {
      res.status(400).json({ error: 'Please select a valid vehicle.' });
      return;
    }
    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidMobile(customerMobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isValidCity(city)) {
      res.status(400).json({ error: 'Please select Gwalior, Indore, or Agra.' });
      return;
    }
    if (!isValidDateStr(pickupDate) || !isValidDateStr(returnDate)) {
      res.status(400).json({ error: 'Please choose valid pickup and return dates.' });
      return;
    }

    const todayIst = getTodayIstDate();
    if (pickupDate < todayIst || returnDate < pickupDate) {
      res.status(400).json({ error: 'Pickup date must be today or later (IST) and return date on or after pickup date.' });
      return;
    }
    if (drivingLicenceNumber.length < 6) {
      res.status(400).json({ error: 'Please enter a valid driving licence number.' });
      return;
    }
    if (!acceptedTerms) {
      res.status(400).json({ error: 'You must accept the DrivingZone Rental Agreement before booking.' });
      return;
    }
    if (!signatureDataUrl.startsWith('data:image/png;base64,') || signatureDataUrl.length < 200 || signatureDataUrl.length > 500000) {
      res.status(400).json({ error: 'Please provide your signature inside the signature box.' });
      return;
    }

    const vehicle = store.vehicles.find((v) => v.id === vehicleId && v.active);
    if (!vehicle) {
      res.status(404).json({ error: 'Selected vehicle is no longer available.' });
      return;
    }

    // Strict server-side double booking prevention
    if (hasOverlappingActiveBooking(vehicle.id, pickupDate, returnDate)) {
      res.status(409).json({
        error: 'Double booking prevented: this vehicle is already reserved for overlapping dates.',
      });
      return;
    }

    const days = calculateRentalDays(pickupDate, returnDate);
    if (days < 1 || days > 90) {
      res.status(400).json({ error: 'Booking duration must be between 1 and 90 days.' });
      return;
    }

    const rentalAmount = vehicle.dailyRate * days;
    const depositAmount = vehicle.deposit;
    const totalAmount = rentalAmount + depositAmount;

    let paymentStatus: Booking['paymentStatus'] = 'Pay at Pickup';
    let paymentMethod: Booking['paymentMethod'] = 'Pay at Pickup';
    let verifiedPaymentId: string | undefined;
    let initialStage: BookingStage = 'Enquiry received';

    if (paymentMode === 'online') {
      const pendingOrder = paymentOrderId ? pendingOrders.get(paymentOrderId) : undefined;
      if (!pendingOrder || pendingOrder.vehicleId !== vehicle.id || pendingOrder.amountInr !== totalAmount) {
        res.status(400).json({ error: 'Payment order mismatch. Please retry payment.' });
        return;
      }

      if (pendingOrder.mode === 'razorpay') {
        const rzpSecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
        const expectedSig = crypto
          .createHmac('sha256', rzpSecret)
          .update(`${paymentOrderId}|${razorpayPaymentId}`)
          .digest('hex');

        if (!razorpayPaymentId || !razorpaySignature || !safeEqualStrings(expectedSig, razorpaySignature)) {
          res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
          return;
        }
        paymentStatus = 'Paid';
        paymentMethod = 'Razorpay Online';
        verifiedPaymentId = razorpayPaymentId;
        initialStage = 'Confirmed';
      } else {
        paymentStatus = 'Paid';
        paymentMethod = 'Sandbox UPI / Card';
        verifiedPaymentId = razorpayPaymentId || `pay_dz_${crypto.randomBytes(6).toString('hex')}`;
        initialStage = 'Confirmed';
      }
      pendingOrders.delete(paymentOrderId);
    }

    const bookingId = `bk_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const randomCode = crypto.randomInt(100000, 999999);
    const cityCode = city.slice(0, 3).toUpperCase();
    const bookingRef = `DZ-${cityCode}-${randomCode}`;
    const nowIst = formatNowIstTimestamp();
    const nowIso = new Date().toISOString();

    const licenceMeta = kycLicenceFileId ? store.files[kycLicenceFileId] : undefined;
    const idMeta = kycIdFileId ? store.files[kycIdFileId] : undefined;

    if (licenceMeta) {
      licenceMeta.ownerMobile = customerMobile;
    }
    if (idMeta) {
      idMeta.ownerMobile = customerMobile;
    }

    const booking: Booking = {
      id: bookingId,
      bookingRef,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      vehicleType: vehicle.type,
      registrationNumber: vehicle.registrationNumber,
      city: vehicle.city,
      pickupDate,
      returnDate,
      days,
      dailyRate: vehicle.dailyRate,
      rentalAmount,
      depositAmount,
      totalAmount,
      customerName,
      customerMobile,
      customerEmail,
      drivingLicenceNumber,
      kycLicenceFileId: licenceMeta?.id,
      kycLicenceName: licenceMeta?.originalName,
      kycIdFileId: idMeta?.id,
      kycIdName: idMeta?.originalName,
      status: initialStage,
      paymentStatus,
      paymentMethod,
      paymentId: verifiedPaymentId,
      paymentOrderId: paymentOrderId || undefined,
      refundStatus: 'Not Due',
      refundAmount: 0,
      deductionAmount: 0,
      agreement: {
        id: `agr_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
        bookingId,
        bookingRef,
        customerName,
        customerMobile,
        customerEmail,
        drivingLicenceNumber,
        vehicleId: vehicle.id,
        vehicleName: vehicle.name,
        vehicleType: vehicle.type,
        registrationNumber: vehicle.registrationNumber,
        city: vehicle.city,
        pickupDate,
        returnDate,
        days,
        dailyRate: vehicle.dailyRate,
        rentalAmount,
        depositAmount,
        totalAmount,
        acceptedTerms: true,
        signatureDataUrl,
        signedAtIst: nowIst,
        signedAtIso: nowIso,
      },
      createdAtIst: nowIst,
      updatedAtIst: nowIst,
    };

    store.bookings.unshift(booking);
    saveDb(store);

    await notifyBookingEvent(
      booking,
      paymentStatus === 'Paid' ? 'New Booking Confirmed (Online Paid)' : 'New Booking Enquiry Received',
    );

    res.status(201).json({ booking });
  });

  // --- Customer Mobile OTP Authentication ---
  app.post('/api/auth/otp/send', async (req, res) => {
    const mobile = sanitizeText(req.body?.mobile, 10);
    if (!isValidMobile(mobile)) {
      res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number (starting with 6–9).' });
      return;
    }

    const now = Date.now();
    const existing = otpStore.get(mobile);
    if (existing && now - existing.windowStart < 10 * 60 * 1000 && existing.requestedCount >= 6) {
      res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes and try again.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHmac('sha256', SESSION_SECRET).update(`${mobile}:${otp}`).digest('hex');
    const requestedCount =
      existing && now - existing.windowStart < 10 * 60 * 1000 ? existing.requestedCount + 1 : 1;

    otpStore.set(mobile, {
      otpHash,
      expiresAt: now + 5 * 60 * 1000,
      attempts: 0,
      requestedCount,
      windowStart: existing && now - existing.windowStart < 10 * 60 * 1000 ? existing.windowStart : now,
    });

    const msg = `${BRAND_NAME}: Your verification OTP is ${otp}. Valid for 5 minutes. Do not share this code.`;
    const notification = await dispatchNotification({
      recipientRole: 'Customer',
      recipientMobile: mobile,
      event: 'Mobile OTP Verification',
      message: msg,
    });

    const isLiveSms = notification.deliveryMode === 'Live Provider';

    res.json({
      sent: true,
      expiresInSeconds: 300,
      deliveryMode: notification.deliveryMode,
      // Only return previewOtp in non-live sandbox mode so users can verify end-to-end without SMS credits
      ...(isLiveSms ? {} : { previewOtp: otp }),
    });
  });

  app.post('/api/auth/otp/verify', (req, res) => {
    const mobile = sanitizeText(req.body?.mobile, 10);
    const otp = sanitizeText(req.body?.otp, 6);

    if (!isValidMobile(mobile) || !/^\d{6}$/.test(otp)) {
      res.status(400).json({ error: 'Enter your 10-digit mobile number and 6-digit OTP.' });
      return;
    }

    const record = otpStore.get(mobile);
    if (!record || Date.now() > record.expiresAt) {
      otpStore.delete(mobile);
      res.status(400).json({ error: 'OTP has expired or was not requested. Please request a new OTP.' });
      return;
    }

    if (record.attempts >= 5) {
      otpStore.delete(mobile);
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Please request a fresh OTP.' });
      return;
    }

    record.attempts += 1;
    const candidateHash = crypto.createHmac('sha256', SESSION_SECRET).update(`${mobile}:${otp}`).digest('hex');

    if (!safeEqualStrings(candidateHash, record.otpHash)) {
      res.status(401).json({ error: 'Incorrect OTP. Please check the 6-digit code and try again.' });
      return;
    }

    otpStore.delete(mobile);

    const token = signToken({
      role: 'customer',
      mobile,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    const bookings = store.bookings.filter((b) => b.customerMobile === mobile);
    res.json({
      token,
      mobile,
      bookings,
    });
  });

  // --- Customer Authenticated Status & Bookings ---
  app.get('/api/bookings/status', requireCustomer, (req: AuthedRequest, res) => {
    const ref = sanitizeText(req.query.ref, 32).toUpperCase();
    const customerMobile = req.session!.mobile!;

    if (!ref) {
      res.status(400).json({ error: 'Please provide your booking reference (e.g. DZ-GWL-123456).' });
      return;
    }

    const booking = store.bookings.find(
      (b) => b.bookingRef.toUpperCase() === ref && b.customerMobile === customerMobile,
    );

    if (!booking) {
      res.status(404).json({
        error: 'No booking found for that reference under your verified mobile number.',
      });
      return;
    }

    res.json({ booking });
  });

  app.get('/api/customer/bookings', requireCustomer, (req: AuthedRequest, res) => {
    const customerMobile = req.session!.mobile!;
    const bookings = store.bookings.filter((b) => b.customerMobile === customerMobile);
    res.json({ bookings, mobile: customerMobile });
  });

  // --- Owner "List Your Vehicle" Enquiry ---
  app.post('/api/enquiries', async (req, res) => {
    const ownerName = sanitizeText(req.body?.ownerName, 100);
    const mobile = sanitizeText(req.body?.mobile, 10);
    const city = sanitizeText(req.body?.city, 30);
    const model = sanitizeText(req.body?.model, 100);
    const registrationNumber = sanitizeText(req.body?.registrationNumber, 20).toUpperCase();

    if (ownerName.length < 2) {
      res.status(400).json({ error: 'Please enter the vehicle owner name.' });
      return;
    }
    if (!isValidMobile(mobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!isValidCity(city)) {
      res.status(400).json({ error: 'Please select Gwalior, Indore, or Agra.' });
      return;
    }
    if (model.length < 2) {
      res.status(400).json({ error: 'Please enter your vehicle make and model.' });
      return;
    }
    if (registrationNumber.length < 4) {
      res.status(400).json({ error: 'Please enter your vehicle registration number.' });
      return;
    }

    const enquiry: OwnerEnquiry = {
      id: `enq_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
      ownerName,
      mobile,
      city,
      model,
      registrationNumber,
      status: 'New',
      createdAtIst: formatNowIstTimestamp(),
    };

    store.enquiries.unshift(enquiry);
    saveDb(store);

    const ownerMobile = (process.env.OWNER_WHATSAPP_NUMBER || '919826000000').replace(/\D/g, '');
    await dispatchNotification({
      recipientRole: 'Owner',
      recipientMobile: ownerMobile,
      event: 'New Partner Vehicle Listing Enquiry',
      message: `${BRAND_NAME} Partner Enquiry: ${ownerName} (${mobile}) wants to list ${model} (${registrationNumber}) in ${city}.`,
    });

    res.status(201).json({ enquiry });
  });

  // --- Password-Protected Admin Auth (Env Password or One-Time First-Run Setup) ---
  app.get('/api/admin/status', (_req, res) => {
    const hasEnvPassword = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
    const hasClaimedPassword = Boolean(store.adminCredential);
    res.json({
      setupRequired: !hasEnvPassword && !hasClaimedPassword,
      authSource: hasEnvPassword ? 'env' : hasClaimedPassword ? 'claimed' : 'unclaimed',
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (envPassword || store.adminCredential) {
      res.status(409).json({ error: 'Admin password is already configured. Please sign in.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Choose an admin password between 8 and 128 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt);

    store.adminCredential = {
      salt,
      hash,
      claimedAtIst: formatNowIstTimestamp(),
    };
    saveDb(store);

    const token = signToken({
      role: 'admin',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    res.status(201).json({ token, claimedAtIst: store.adminCredential.claimedAtIst });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the admin password.' });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    let authenticated = false;

    if (envPassword) {
      authenticated = safeEqualStrings(password, envPassword);
    } else if (store.adminCredential) {
      const candidateHash = hashPasswordScrypt(password, store.adminCredential.salt);
      authenticated = safeEqualStrings(candidateHash, store.adminCredential.hash);
    } else {
      res.status(400).json({ error: 'No admin password has been set yet. Complete first-run setup.' });
      return;
    }

    if (!authenticated) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const token = signToken({
      role: 'admin',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    res.json({ token });
  });

  // --- Protected Admin Endpoints ---
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    res.json({
      vehicles: store.vehicles,
      bookings: store.bookings,
      enquiries: store.enquiries,
      notifications: store.notifications,
      todayIst: getTodayIstDate(),
    });
  });

  app.post('/api/admin/vehicles', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const name = sanitizeText(body.name, 100);
    const type = sanitizeText(body.type, 20) as VehicleType;
    const city = sanitizeText(body.city, 20) as City;
    const seats = Number(body.seats);
    const fuel = sanitizeText(body.fuel, 20) as FuelType;
    const gear = sanitizeText(body.gear, 20) as GearType;
    const dailyRate = Math.round(Number(body.dailyRate));
    const deposit = Math.round(Number(body.deposit));
    const registrationNumber = sanitizeText(body.registrationNumber, 20).toUpperCase();

    if (name.length < 2 || !VALID_TYPES.includes(type) || !isValidCity(city)) {
      res.status(400).json({ error: 'Provide valid vehicle name, type, and city.' });
      return;
    }
    if (!Number.isInteger(seats) || seats < 1 || seats > 12 || !VALID_FUELS.includes(fuel) || !VALID_GEARS.includes(gear)) {
      res.status(400).json({ error: 'Provide valid seats, fuel, and transmission.' });
      return;
    }
    if (!Number.isFinite(dailyRate) || dailyRate < 100 || dailyRate > 50000 || !Number.isFinite(deposit) || deposit < 0 || deposit > 100000) {
      res.status(400).json({ error: 'Provide valid daily rate (₹100–₹50,000) and deposit (₹0–₹100,000).' });
      return;
    }
    if (registrationNumber.length < 4) {
      res.status(400).json({ error: 'Provide a valid registration number.' });
      return;
    }

    const vehicle: Vehicle = {
      id: `veh_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      name,
      type,
      city,
      seats,
      fuel,
      gear,
      dailyRate,
      deposit,
      registrationNumber,
      imageUrl: CATEGORY_IMAGES[type],
      active: body.active !== false,
      updatedAt: formatNowIstTimestamp(),
    };

    store.vehicles.unshift(vehicle);
    saveDb(store);
    res.status(201).json({ vehicle });
  });

  app.patch('/api/admin/vehicles/:id', requireAdmin, (req, res) => {
    const vehicleId = req.params.id;
    if (!isValidIdParam(vehicleId)) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }

    const vehicle = store.vehicles.find((v) => v.id === vehicleId);
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }

    const body = req.body ?? {};
    if (body.name !== undefined) {
      const name = sanitizeText(body.name, 100);
      if (name.length >= 2) vehicle.name = name;
    }
    if (body.type !== undefined && VALID_TYPES.includes(body.type)) {
      vehicle.type = body.type;
      vehicle.imageUrl = CATEGORY_IMAGES[vehicle.type];
    }
    if (body.city !== undefined && isValidCity(body.city)) {
      vehicle.city = body.city;
    }
    if (body.seats !== undefined) {
      const seats = Number(body.seats);
      if (Number.isInteger(seats) && seats >= 1 && seats <= 12) vehicle.seats = seats;
    }
    if (body.fuel !== undefined && VALID_FUELS.includes(body.fuel)) {
      vehicle.fuel = body.fuel;
    }
    if (body.gear !== undefined && VALID_GEARS.includes(body.gear)) {
      vehicle.gear = body.gear;
    }
    if (body.dailyRate !== undefined) {
      const rate = Math.round(Number(body.dailyRate));
      if (Number.isFinite(rate) && rate >= 100 && rate <= 50000) vehicle.dailyRate = rate;
    }
    if (body.deposit !== undefined) {
      const dep = Math.round(Number(body.deposit));
      if (Number.isFinite(dep) && dep >= 0 && dep <= 100000) vehicle.deposit = dep;
    }
    if (body.registrationNumber !== undefined) {
      const reg = sanitizeText(body.registrationNumber, 20).toUpperCase();
      if (reg.length >= 4) vehicle.registrationNumber = reg;
    }
    if (typeof body.active === 'boolean') {
      vehicle.active = body.active;
    }
    vehicle.updatedAt = formatNowIstTimestamp();

    saveDb(store);
    res.json({ vehicle });
  });

  app.delete('/api/admin/vehicles/:id', requireAdmin, (req, res) => {
    const vehicleId = req.params.id;
    if (!isValidIdParam(vehicleId)) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }
    const idx = store.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx === -1) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    store.vehicles.splice(idx, 1);
    saveDb(store);
    res.json({ deleted: true });
  });

  app.patch('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
    const bookingId = req.params.id;
    if (!isValidIdParam(bookingId)) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }

    const booking = store.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const body = req.body ?? {};
    const prevStatus = booking.status;

    if (body.status !== undefined) {
      if (!ALL_BOOKING_STATUSES.includes(body.status)) {
        res.status(400).json({ error: 'Invalid booking stage.' });
        return;
      }
      booking.status = body.status;
    }

    if (body.paymentStatus !== undefined && ['Pending', 'Paid', 'Pay at Pickup'].includes(body.paymentStatus)) {
      booking.paymentStatus = body.paymentStatus;
    }

    if (body.deductionAmount !== undefined) {
      const ded = Math.max(0, Math.min(booking.depositAmount, Math.round(Number(body.deductionAmount) || 0)));
      booking.deductionAmount = ded;
      booking.refundAmount = Math.max(0, booking.depositAmount - ded);
    }

    if (body.refundStatus !== undefined && VALID_REFUND_STATUSES.includes(body.refundStatus)) {
      booking.refundStatus = body.refundStatus;
      booking.refundUpdatedAtIst = formatNowIstTimestamp();
      if (booking.refundStatus === 'Refunded' && booking.refundAmount === 0 && booking.deductionAmount === 0) {
        booking.refundAmount = booking.depositAmount;
      }
    }

    if (booking.status === 'Deposit refunded') {
      booking.refundStatus = 'Refunded';
      booking.refundAmount = Math.max(0, booking.depositAmount - booking.deductionAmount);
      booking.refundUpdatedAtIst = formatNowIstTimestamp();
    } else if (booking.status === 'Vehicle returned' && booking.refundStatus === 'Not Due') {
      booking.refundStatus = 'Pending';
      booking.refundAmount = Math.max(0, booking.depositAmount - booking.deductionAmount);
    }

    if (body.refundReference !== undefined) {
      booking.refundReference = sanitizeText(body.refundReference, 60);
    }
    if (body.refundNote !== undefined) {
      booking.refundNote = sanitizeText(body.refundNote, 240);
    }

    booking.updatedAtIst = formatNowIstTimestamp();
    saveDb(store);

    if (booking.status !== prevStatus) {
      await notifyBookingEvent(booking, `Status Updated to "${booking.status}"`);
    }

    res.json({ booking });
  });

  app.patch('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
    const enquiryId = req.params.id;
    if (!isValidIdParam(enquiryId)) {
      res.status(400).json({ error: 'Invalid enquiry ID.' });
      return;
    }
    const enquiry = store.enquiries.find((e) => e.id === enquiryId);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    if (!VALID_ENQUIRY_STATUSES.includes(req.body?.status)) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }
    enquiry.status = req.body.status;
    saveDb(store);
    res.json({ enquiry });
  });

  // --- Private KYC File Retrieval (Admin Only, Strict Path Confinement) ---
  app.get('/api/admin/uploads/:fileId', requireAdmin, (req, res) => {
    const fileId = req.params.fileId;
    if (!isValidIdParam(fileId)) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }

    const meta = store.files[fileId];
    if (!meta) {
      res.status(404).json({ error: 'Private document not found.' });
      return;
    }

    const resolved = path.resolve(PRIVATE_UPLOAD_DIR, meta.filename);
    if (!resolved.startsWith(PRIVATE_UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Private document file missing.' });
      return;
    }

    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${meta.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(resolved);
  });

  // --- Admin Custom Logo Upload ---
  app.post('/api/admin/logo', requireAdmin, uploadMiddleware.single('logo'), (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a logo image.' });
      return;
    }
    const ext = ALLOWED_LOGO_MIMES[file.mimetype];
    if (!ext || !validateMagicBytes(file.buffer, file.mimetype)) {
      res.status(400).json({ error: 'Upload a valid PNG, JPG, or WebP logo image.' });
      return;
    }
    const filename = `custom_logo_${Date.now()}${ext}`;
    const resolved = path.resolve(BRAND_DIR, filename);
    if (!resolved.startsWith(BRAND_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid logo path.' });
      return;
    }
    fs.writeFileSync(resolved, file.buffer);
    store.customLogoFilename = filename;
    saveDb(store);

    res.json({
      logoUrl: `/api/brand/logo?v=${encodeURIComponent(filename)}`,
    });
  });

  // --- Frontend Serving (Vite Dev Middleware or Static Production Build) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DrivingZone Self Rental server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
