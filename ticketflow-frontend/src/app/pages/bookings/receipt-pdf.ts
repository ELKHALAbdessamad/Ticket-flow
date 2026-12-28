import { jsPDF } from 'jspdf';
import type { Booking } from '../../models/booking.model';

function money(amount: number | undefined, currency = 'EUR'): string {
  const safe = Number.isFinite(amount) ? (amount as number) : 0;
  return `${safe.toFixed(2).replace('.', ',')} ${currency || 'EUR'}`;
}

export function downloadBookingReceiptPdf(booking: Booking, customerLabel?: string): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = 210;
  const margin = 18;

  // Header band
  doc.setFillColor(27, 17, 32);
  doc.rect(0, 0, w, 36, 'F');
  doc.setFillColor(134, 27, 90);
  doc.rect(margin, 10, 12, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TF', margin + 6, 17.5, { align: 'center' });
  doc.setFontSize(18);
  doc.text('TicketFlow', margin + 17, 18.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('REÇU DE RÉSERVATION', w - margin, 18.5, { align: 'right' });

  // Reference & status block
  let y = 50;
  doc.setTextColor(27, 17, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`Référence : ${booking.bookingReference}`, margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(95, 83, 97);
  y += 7;
  const created = booking.createdAt
    ? new Date(booking.createdAt).toLocaleString('fr-FR')
    : 'Non renseignée';
  doc.text(`Émis le : ${created}`, margin, y);
  y += 6;
  doc.text(`Statut : ${booking.status}`, margin, y);
  if (customerLabel) {
    y += 6;
    doc.text(`Client : ${customerLabel}`, margin, y);
  }

  // Table header
  y += 14;
  doc.setFillColor(244, 236, 241);
  doc.rect(margin, y, w - margin * 2, 10, 'F');
  doc.setTextColor(27, 17, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Désignation', margin + 4, y + 6.5);
  doc.text('Qté', w - margin - 52, y + 6.5, { align: 'right' });
  doc.text('Prix unit.', w - margin - 28, y + 6.5, { align: 'right' });
  doc.text('Total', w - margin - 4, y + 6.5, { align: 'right' });
  y += 10;

  // Table rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const line of booking.lines ?? []) {
    const label = [line.eventTitle, line.ticketTierName].filter(Boolean).join(' — ') || `Tarif #${line.ticketTierId}`;
    const lineTotal = line.lineTotal ?? line.unitPrice * line.quantity;
    doc.setDrawColor(236, 229, 234);
    doc.line(margin, y + 10, w - margin, y + 10);
    doc.setTextColor(28, 22, 29);
    doc.text(label.slice(0, 62), margin + 4, y + 6.5);
    doc.text(String(line.quantity), w - margin - 52, y + 6.5, { align: 'right' });
    doc.text(money(line.unitPrice, booking.currency), w - margin - 28, y + 6.5, { align: 'right' });
    doc.text(money(lineTotal, booking.currency), w - margin - 4, y + 6.5, { align: 'right' });
    y += 10;
  }

  // Grand total
  y += 8;
  doc.setFillColor(249, 247, 248);
  doc.setDrawColor(229, 221, 226);
  doc.rect(w - margin - 76, y, 76, 14, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(134, 27, 90);
  doc.text('TOTAL', w - margin - 70, y + 9);
  doc.text(money(booking.totalAmount, booking.currency), w - margin - 5, y + 9, { align: 'right' });

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(95, 83, 97);
  doc.text(
    'Document récapitulatif généré par TicketFlow (paiement simulé localement). Ne constitue pas un billet d’entrée — utilisez votre billet QR PDF.',
    margin,
    280,
    { maxWidth: w - margin * 2 }
  );

  doc.save(`recu-${booking.bookingReference}.pdf`);
}
