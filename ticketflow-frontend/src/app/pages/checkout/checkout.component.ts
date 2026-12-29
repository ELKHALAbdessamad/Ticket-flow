import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Event, TicketTier } from '../../models/event.model';
import { EventService } from '../../services/event.service';
import { CheckoutService } from '../../services/checkout.service';
import { ProFeaturesService, PromoValidation } from '../../services/pro-features.service';
import { CurrencyService, SupportedCurrency } from '../../services/currency.service';

@Component({ standalone: true, imports: [CommonModule, FormsModule, RouterLink], templateUrl: './checkout.component.html', styleUrl: './checkout.component.scss' })
export class CheckoutComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly events = inject(EventService);
  private readonly checkout = inject(CheckoutService);
  private readonly pro = inject(ProFeaturesService);
  readonly currency = inject(CurrencyService);
  private attempt?: { quantity: number; key: string };
  private countdownTimer?: number;
  remainingSeconds = 600;
  readonly currencies: SupportedCurrency[] = ['EUR', 'MAD', 'USD'];
  paymentMethod: 'CREDIT_CARD' | 'DEBIT_CARD' | 'PAYPAL' | 'BANK_TRANSFER' = 'CREDIT_CARD';
  cardHolder = '';
  cardNumber = '';
  cardExpiry = '';
  cardCvc = '';
  promoCode = '';
  promoResult: PromoValidation | null = null;
  promoChecking = false;
  addons = [
    { id: 'parking', label: 'Place de parking VIP', price: 8, selected: false },
    { id: 'drink', label: 'Boisson d’accueil', price: 5, selected: false },
    { id: 'program', label: 'Programme collector', price: 6, selected: false }
  ];
  event: Event | null = null; tier: TicketTier | null = null; quantity = 1; loading = true; submitting = false; error = ''; success = '';
  ngOnInit(): void {
    this.startCountdown();
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.events.getEvent(id).subscribe({ next: event => { this.event = event;
      const tier = this.route.snapshot.queryParamMap.get('tier');
      const requestedQuantity = Number(this.route.snapshot.queryParamMap.get('quantity'));
      this.tier = event.ticketTiers.find(candidate => this.isOnSale(candidate) && (tier === null || candidate.id === Number(tier))) ?? null;
      if (this.tier && Number.isSafeInteger(requestedQuantity) && requestedQuantity > 0) {
        this.quantity = Math.min(requestedQuantity, this.tier.quantity);
      }
      if (!this.tier && tier !== null) this.error = 'Le tarif sélectionné ne peut plus être réservé.';
      this.loading = false; }, error: () => { this.error = 'Impossible de charger la réservation.'; this.loading = false; } });
  }
  ngOnDestroy(): void {
    if (this.countdownTimer !== undefined) {
      window.clearInterval(this.countdownTimer);
    }
  }

  get countdownLabel(): string {
    const mins = Math.floor(this.remainingSeconds / 60);
    const secs = this.remainingSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  private startCountdown(): void {
    this.countdownTimer = window.setInterval(() => {
      if (this.remainingSeconds > 0 && !this.success) {
        this.remainingSeconds--;
      } else if (this.remainingSeconds === 0 && this.countdownTimer !== undefined) {
        window.clearInterval(this.countdownTimer);
      }
    }, 1000);
  }

  formatCardNumber(): void {
    const digits = this.cardNumber.replace(/\D/g, '').slice(0, 16);
    this.cardNumber = digits.replace(/(.{4})/g, '$1 ').trim();
  }

  formatExpiry(): void {
    const digits = this.cardExpiry.replace(/\D/g, '').slice(0, 4);
    this.cardExpiry = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  }

  isOnSale(tier: TicketTier): boolean { const now = Date.now(); return this.event?.status === 'PUBLISHED' && now < Date.parse(this.event.startDateTime) && now >= Date.parse(tier.salesStartDate) && now < Date.parse(tier.salesEndDate) && tier.quantity > 0; }
  get addonsTotal(): number { return this.addons.filter(a => a.selected).reduce((sum, a) => sum + a.price, 0); }
  get subtotal(): number { return (this.tier ? this.tier.price * this.quantity : 0) + this.addonsTotal; }
  get discountAmount(): number { return this.promoResult?.valid ? Number(this.promoResult.discountAmount ?? 0) : 0; }
  get total(): number { return Math.max(0, this.subtotal - this.discountAmount); }
  changeQuantity(delta: number): void { if (this.tier) { this.quantity = Math.max(1, Math.min(this.quantity + delta, this.tier.quantity)); this.promoResult = null; } }
  applyPromo(): void {
    if (!this.promoCode.trim() || !this.event) return;
    this.promoChecking = true;
    this.pro.validatePromo(this.promoCode.trim(), this.event.id, this.subtotal).subscribe({
      next: res => { this.promoChecking = false; this.promoResult = res; },
      error: () => { this.promoChecking = false; this.promoResult = { valid: false, reason: 'Vérification impossible pour le moment.' }; }
    });
  }
  submit(): void {
    if (!this.event || !this.tier || this.submitting || this.success) return;
    this.submitting = true; this.error = '';
    if (this.attempt?.quantity !== this.quantity) {
      this.attempt = { quantity: this.quantity, key: this.checkout.newAttemptKey() };
    }
    this.checkout.reserveAndPay(this.event.id, this.tier.id, this.quantity, this.attempt.key, this.paymentMethod).subscribe({ next: result => { this.submitting = false;
      if (result.payment.status === 'SUCCESS') {
        this.success = `Paiement confirmé. Référence : ${result.booking.bookingReference}.`;
        void this.router.navigate(['/billets'], { queryParams: { reservation: result.booking.id }, replaceUrl: true });
      } else if (result.payment.status === 'PENDING' || result.payment.status === 'PROCESSING') {
        this.success = `Paiement en cours de confirmation. Référence : ${result.booking.bookingReference}.`;
      } else {
        this.attempt = undefined;
        this.error = `Le paiement a échoué. Référence : ${result.booking.bookingReference}. Vous pouvez réessayer.`;
      } }, error: error => { this.error = this.checkoutError(error); this.submitting = false; } });
  }

  private checkoutError(error: { status: number; url?: string }): string {
    if (error.status === 401) return 'Votre session a expiré. Reconnectez-vous.';
    const path = error.url?.split('?')[0] ?? '';
    const stage = path.includes('/customers') ? 'Profil client'
      : path.includes('/payments') ? 'Paiement' : 'Réservation';
    if (error.status === 409 && stage === 'Réservation') return 'Les places sélectionnées ne sont plus disponibles.';
    return error.status ? stage + ' indisponible (HTTP ' + error.status + ').' : stage + ' indisponible.';
  }
}
