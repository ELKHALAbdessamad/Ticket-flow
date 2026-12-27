import { Ticket, TicketGroup } from '../../models/ticket.model';

function truncateLines(pdf: any, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = pdf.splitTextToSize(text, width);
  if (lines.length > maxLines) {
    lines.splice(maxLines);
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
  }
  return lines;
}

function drawFrame(pdf: any): void {
  pdf.setFillColor('#ffffff');
  pdf.rect(0, 0, 105, 196, 'F');
  pdf.setDrawColor('#d9c2d5');
  pdf.setLineWidth(0.4);
  pdf.roundedRect(3, 3, 99, 190, 3, 3, 'S');
}

function drawField(pdf: any, label: string, value: string, x: number, y: number, maxWidth: number): void {
  pdf.setTextColor('#6b2854');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.text(label.toUpperCase(), x, y);
  pdf.setTextColor('#1b0e24');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.text(truncateLines(pdf, value, maxWidth, 2), x, y + 5, { lineHeightFactor: 1.15 });
}

export async function downloadTicketPdf(ticket: Ticket, issued: string, event?: { date: string; venue: string }): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [105, 196] });
  pdf.setProperties({ title: 'Billet TicketFlow ' + ticket.ticketCode, creator: 'TicketFlow' });
  drawFrame(pdf);

  pdf.setFillColor('#28132e');
  pdf.roundedRect(3, 3, 99, 52, 3, 3, 'F');
  pdf.rect(3, 46, 99, 9, 'F');
  pdf.setTextColor('#ffa3dc');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('TICKETFLOW · BILLET OFFICIEL', 10, 13);
  pdf.setTextColor('#ffffff');
  pdf.setFontSize(17);
  pdf.text(truncateLines(pdf, ticket.eventTitle || 'Événement #' + ticket.eventId, 85, 3), 10, 24, { lineHeightFactor: 1.12 });

  drawField(pdf, 'Tarif', ticket.ticketTierName || 'Entrée', 10, 64, 48);
  drawField(pdf, 'Admission', '1 personne', 64, 64, 32);
  if (event) {
    drawField(pdf, 'Date & heure', event.date, 10, 79, 85);
    if (event.venue) {
      drawField(pdf, 'Lieu', event.venue, 10, 93, 85);
    }
  } else {
    drawField(pdf, 'Émis le', issued, 10, 79, 85);
  }

  pdf.setDrawColor('#9b658c');
  pdf.setLineWidth(0.35);
  pdf.setLineDashPattern([1.5, 1.5], 0);
  pdf.line(7, 106, 98, 106);
  pdf.setLineDashPattern([], 0);

  if (!ticket.qrCodeData || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(ticket.qrCodeData)) {
    throw new Error('QR code indisponible');
  }
  pdf.setDrawColor('#d9c2d5');
  pdf.setLineWidth(0.4);
  pdf.setFillColor('#ffffff');
  pdf.roundedRect(20.5, 111, 64, 64, 2, 2, 'FD');
  pdf.addImage(ticket.qrCodeData, 'PNG', 25.5, 116, 54, 54);

  pdf.setTextColor('#1b0e24');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(ticket.ticketCode, 52.5, 182, { align: 'center', maxWidth: 86 });
  pdf.setTextColor('#604b64');
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text('Présentez ce QR code à l’entrée · Usage unique', 52.5, 188, { align: 'center' });
  pdf.save('ticketflow-' + ticket.id + '.pdf');
}

export async function downloadGroupTicketPdf(group: TicketGroup, event?: { date: string; venue: string }): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [105, 196] });
  pdf.setProperties({ title: 'Pass Groupe TicketFlow ' + group.groupCode, creator: 'TicketFlow' });
  drawFrame(pdf);

  pdf.setFillColor('#6b1b6b');
  pdf.roundedRect(3, 3, 99, 52, 3, 3, 'F');
  pdf.rect(3, 46, 99, 9, 'F');
  pdf.setTextColor('#ffa3dc');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('TICKETFLOW · PASS GROUPE', 10, 13);
  pdf.setTextColor('#ffffff');
  pdf.setFontSize(17);
  pdf.text(truncateLines(pdf, group.eventTitle || 'Événement #' + group.eventId, 85, 3), 10, 24, { lineHeightFactor: 1.12 });

  drawField(pdf, 'Tarifs & places', group.tierSummary || `${group.totalPlaces} places`, 10, 64, 52);
  drawField(pdf, 'Restantes', `${group.remainingPlaces} / ${group.totalPlaces}`, 66, 64, 30);
  if (event) {
    drawField(pdf, 'Date & heure', event.date, 10, 79, 85);
    if (event.venue) {
      drawField(pdf, 'Lieu', event.venue, 10, 93, 85);
    }
  }

  pdf.setDrawColor('#9b658c');
  pdf.setLineWidth(0.35);
  pdf.setLineDashPattern([1.5, 1.5], 0);
  pdf.line(7, 106, 98, 106);
  pdf.setLineDashPattern([], 0);

  if (!group.qrCodeData || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(group.qrCodeData)) {
    throw new Error('QR code de groupe indisponible');
  }
  pdf.setDrawColor('#d9c2d5');
  pdf.setLineWidth(0.4);
  pdf.setFillColor('#ffffff');
  pdf.roundedRect(20.5, 111, 64, 64, 2, 2, 'FD');
  pdf.addImage(group.qrCodeData, 'PNG', 25.5, 116, 54, 54);

  pdf.setTextColor('#1b0e24');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.text(group.groupCode, 52.5, 182, { align: 'center', maxWidth: 90 });
  pdf.setTextColor('#604b64');
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text('Validation possible place par place ou tout en une fois', 52.5, 188, { align: 'center' });
  pdf.save('ticketflow-groupe-' + group.bookingId + '.pdf');
}
