import crypto from 'node:crypto';
import { getDatabase } from '@netlify/database';
import type { Config, Context } from '@netlify/server';

// Shared Postgres client, reused across requests. Credentials are injected by Netlify.
const db = getDatabase();

const CITIES = ['Gwalior', 'Indore', 'Agra'] as const;
const BRAND_NAME = 'DrivingZone Self Rental';

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, maxLen);
}

function formatIst(date: Date): string {
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${formatter.format(date)} IST`;
}

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

// Optional owner alert over WhatsApp Cloud API or MSG91 SMS. Runs only when the
// provider secrets are set as environment variables; never blocks the response.
async function notifyOwner(message: string): Promise<void> {
  const ownerDigits = (process.env.OWNER_WHATSAPP_NUMBER || '').replace(/\D/g, '');
  if (!ownerDigits) return;
  const to = ownerDigits.length === 10 ? `91${ownerDigits}` : ownerDigits;

  const waToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const msg91Key = process.env.MSG91_AUTH_KEY?.trim();

  try {
    if (waToken && waPhoneId) {
      await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${waToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: message } }),
      });
    } else if (msg91Key) {
      await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: { authkey: msg91Key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template_id: process.env.MSG91_TEMPLATE_ID || '',
          recipients: [{ mobiles: to, message }],
        }),
      });
    }
  } catch (err) {
    console.error('Owner notification failed:', err instanceof Error ? err.message : err);
  }
}

async function createEnquiry(req: Request, context: Context): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid body');
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonError('Invalid request. Please refresh the page and try again.', 400);
  }

  const ownerName = sanitizeText(body.ownerName, 100);
  const mobile = sanitizeText(body.mobile, 10);
  const city = sanitizeText(body.city, 30);
  const model = sanitizeText(body.model, 100);
  const registrationNumber = sanitizeText(body.registrationNumber, 20).toUpperCase();

  if (ownerName.length < 2) {
    return jsonError('Please enter the vehicle owner name.', 400);
  }
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    return jsonError('Please enter a valid 10-digit Indian mobile number.', 400);
  }
  if (!(CITIES as readonly string[]).includes(city)) {
    return jsonError('Please select Gwalior, Indore, or Agra.', 400);
  }
  if (model.length < 2) {
    return jsonError('Please enter your vehicle make and model.', 400);
  }
  if (registrationNumber.length < 4 || !/^[A-Z0-9 -]+$/.test(registrationNumber)) {
    return jsonError('Please enter a valid vehicle registration number.', 400);
  }

  const id = `enq_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;

  let createdAt: Date;
  try {
    const [row] = await db.sql`
      INSERT INTO owner_enquiries (id, owner_name, mobile, city, vehicle_model, registration_number)
      VALUES (${id}, ${ownerName}, ${mobile}, ${city}, ${model}, ${registrationNumber})
      RETURNING created_at
    `;
    createdAt = new Date(row.created_at);
  } catch (err) {
    console.error('Failed to save owner enquiry:', err instanceof Error ? err.message : err);
    return jsonError(
      'We could not save your enquiry right now. Please try again in a few minutes.',
      500,
    );
  }

  context.waitUntil(
    notifyOwner(
      `${BRAND_NAME} Partner Enquiry: ${ownerName} (${mobile}) wants to list ${model} (${registrationNumber}) in ${city}.`,
    ),
  );

  return Response.json(
    {
      enquiry: {
        id,
        ownerName,
        mobile,
        city,
        model,
        registrationNumber,
        status: 'New',
        createdAtIst: formatIst(createdAt),
      },
    },
    { status: 201, headers: { 'Cache-Control': 'no-store' } },
  );
}

export default async (req: Request, context: Context): Promise<Response> => {
  const { pathname } = new URL(req.url);

  if (pathname === '/api/enquiries' || pathname === '/api/enquiries/') {
    if (req.method === 'POST') {
      return createEnquiry(req, context);
    }
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', Allow: 'POST' },
    });
  }

  return jsonError('Not found.', 404);
};

export const config: Config = {
  path: ['/api/enquiries', '/api/enquiries/'],
};
