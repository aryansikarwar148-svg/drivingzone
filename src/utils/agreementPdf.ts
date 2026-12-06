import { jsPDF } from 'jspdf';
import { BRAND_NAME, BRAND_TAGLINE, RENTAL_AGREEMENT_CLAUSES } from '../constants.ts';
import type { SignedAgreement } from '../types.ts';
import { formatDisplayDate } from './ist.ts';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function formatRs(amount: number): string {
  return `Rs. ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(amount))}`;
}

export async function downloadAgreementPdf(agreement: SignedAgreement, logoUrl: string): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  // Dark Navy Header Band (#101827)
  doc.setFillColor(16, 24, 39);
  doc.rect(0, 0, pageWidth, 34, 'F');

  // White Box for Logo on Dark Header
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, 6, 22, 22, 2.5, 2.5, 'F');

  const logoDataUrl = await loadImageAsDataUrl(logoUrl);
  if (logoDataUrl) {
    const format = logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
    try {
      doc.addImage(logoDataUrl, format, margin + 1.5, 7.5, 19, 19);
    } catch {
      // Fallback text if image decode fails
      doc.setTextColor(16, 24, 39);
      doc.setFontSize(8);
      doc.text('DZ', margin + 8, 19);
    }
  }

  // Brand Title & Tagline
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(BRAND_NAME, margin + 27, 14);

  doc.setTextColor(245, 166, 35);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(BRAND_TAGLINE, margin + 27, 20.5);

  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.5);
  doc.text('SELF-DRIVE VEHICLE RENTAL AGREEMENT (GWALIOR · INDORE · AGRA)', margin + 27, 27);

  // Ref & Timestamp Row
  let y = 42;
  doc.setFillColor(243, 244, 246);
  doc.roundedRect(margin, y - 5, contentWidth, 12, 2, 2, 'F');
  doc.setTextColor(16, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Booking Ref: ${agreement.bookingRef}`, margin + 4, y + 2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Signed On: ${agreement.signedAtIst}`, pageWidth - margin - 4, y + 2, { align: 'right' });

  // Customer & Vehicle Summary Grid
  y += 14;
  const colWidth = (contentWidth - 6) / 2;

  // Customer Box
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, colWidth, 38, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(16, 24, 39);
  doc.text('Customer Details', margin + 4, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Name: ${agreement.customerName}`, margin + 4, y + 13);
  doc.text(`Mobile: +91 ${agreement.customerMobile}`, margin + 4, y + 18.5);
  doc.text(`Email: ${agreement.customerEmail}`, margin + 4, y + 24);
  doc.text(`DL Number: ${agreement.drivingLicenceNumber}`, margin + 4, y + 29.5);
  doc.text(`Pickup City: ${agreement.city}`, margin + 4, y + 35);

  // Vehicle & Trip Box
  const rightX = margin + colWidth + 6;
  doc.roundedRect(rightX, y, colWidth, 38, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(16, 24, 39);
  doc.text('Vehicle & Rental Schedule (IST)', rightX + 4, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Vehicle: ${agreement.vehicleName}`, rightX + 4, y + 13);
  doc.text(`Category / Reg: ${agreement.vehicleType} (${agreement.registrationNumber})`, rightX + 4, y + 18.5);
  doc.text(`Pickup Date: ${formatDisplayDate(agreement.pickupDate)} (IST)`, rightX + 4, y + 24);
  doc.text(`Return Date: ${formatDisplayDate(agreement.returnDate)} (IST)`, rightX + 4, y + 29.5);
  doc.text(`Duration: ${agreement.days} Day${agreement.days > 1 ? 's' : ''}`, rightX + 4, y + 35);

  // Fare Summary Strip
  y += 44;
  doc.setFillColor(254, 249, 238);
  doc.setDrawColor(245, 166, 35);
  doc.roundedRect(margin, y, contentWidth, 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Rental (${formatRs(agreement.dailyRate)} x ${agreement.days}d)`, margin + 4, y + 6.5);
  doc.text('Refundable Security Deposit', margin + 66, y + 6.5);
  doc.text('Total Payable', margin + 132, y + 6.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 24, 39);
  doc.text(formatRs(agreement.rentalAmount), margin + 4, y + 13.5);
  doc.text(formatRs(agreement.depositAmount), margin + 66, y + 13.5);
  doc.text(formatRs(agreement.totalAmount), margin + 132, y + 13.5);

  // Client Responsibilities Section
  y += 26;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(16, 24, 39);
  doc.text('Client Responsibilities & Self-Drive Terms', margin, y);

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(30, 41, 59);

  RENTAL_AGREEMENT_CLAUSES.forEach((clause, index) => {
    const wrapped = doc.splitTextToSize(`${index + 1}. ${clause}`, contentWidth - 4);
    doc.text(wrapped, margin + 2, y);
    y += wrapped.length * 4.8 + 2.2;
  });

  // Acceptance & Signature Block
  y += 5;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 44, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(16, 24, 39);
  doc.text('Customer Consent & Digital Signature', margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(71, 85, 105);
  const consentText = doc.splitTextToSize(
    `[Confirmed] I, ${agreement.customerName}, confirm that I have read, understood, and voluntarily accepted all clauses of this DrivingZone Self Rental Agreement on ${agreement.signedAtIst}.`,
    contentWidth - 8,
  );
  doc.text(consentText, margin + 4, y + 12);

  // Render customer signature image
  if (agreement.signatureDataUrl && agreement.signatureDataUrl.startsWith('data:image/png;base64,')) {
    try {
      doc.addImage(agreement.signatureDataUrl, 'PNG', margin + 6, y + 20, 62, 18);
    } catch {
      // Skip if signature decode fails
    }
  }

  doc.setDrawColor(148, 163, 184);
  doc.line(margin + 6, y + 39, margin + 74, y + 39);
  doc.setFontSize(7.8);
  doc.text(`Customer Signature (${agreement.customerName})`, margin + 6, y + 42.5);

  doc.line(pageWidth - margin - 68, y + 39, pageWidth - margin - 6, y + 39);
  doc.text('For DrivingZone Self Rental', pageWidth - margin - 68, y + 42.5);

  // Footer
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${BRAND_NAME} · Serving Gwalior, Indore & Agra, India · Electronically Signed Agreement Copy (${agreement.id})`,
    pageWidth / 2,
    287,
    { align: 'center' },
  );

  doc.save(`DrivingZone-Agreement-${agreement.bookingRef}.pdf`);
}
