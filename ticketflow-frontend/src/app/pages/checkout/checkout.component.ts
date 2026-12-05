import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Event, TicketTier } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { CheckoutService } from '../../services/checkout.service';

@Component({ standalone: true, imports: [CommonModule, RouterLink], templateUrl: './checkout.component.html', styleUrl: './checkout.component.scss' })
export class CheckoutComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly events = inject(EventService);
  private readonly checkout = inject(CheckoutService);
  event: Event | null = null; tier: TicketTier | null = null; quantity = 1; loading = true; submitting = false; error = ''; success = '';
  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.events.getEvent(id).subscribe({ next: event => { this.event = event; this.tier = event.ticketTiers.find(candidate => this.isOnSale(candidate)) ?? null; this.loading = false; }, error: () => { this.error = 'Impossible de charger la réservation.'; this.loading = false; } });
  }
  isOnSale(tier: TicketTier): boolean { const now = Date.now(); return this.event?.status === 'PUBLISHED' && now < Date.parse(this.event.startDateTime) && now >= Date.parse(tier.salesStartDate) && now < Date.parse(tier.salesEndDate) && tier.quantity > 0; }
  get total(): number { return this.tier ? this.tier.price * this.quantity : 0; }
  changeQuantity(delta: number): void { if (this.tier) this.quantity = Math.max(1, Math.min(this.quantity + delta, this.tier.quantity)); }
  submit(): void {
    if (!this.event || !this.tier || this.submitting) return;
    this.submitting = true; this.error = '';
    this.checkout.reserveAndPay(this.event.id, this.tier.id, this.quantity).subscribe({ next: result => { this.success = `Paiement confirmé (${result.payment.paymentReference}). Référence : ${result.booking.bookingReference}.`; this.submitting = false; }, error: error => { this.error = error.status === 409 ? 'Les places sélectionnées ne sont plus disponibles.' : 'La réservation ou le paiement a échoué.'; this.submitting = false; } });
  }
}
