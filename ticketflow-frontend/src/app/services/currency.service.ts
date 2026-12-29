import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type SupportedCurrency = 'EUR' | 'MAD' | 'USD';

interface CachedRates {
  rates: Record<SupportedCurrency, number>;
  updatedAt: string;
  live: boolean;
}

const DEFAULT_RATES: Record<SupportedCurrency, number> = {
  EUR: 1,
  MAD: 10.85,
  USD: 1.08
};

const CACHE_KEY = 'tf_fx_rates_v1';
const PREF_KEY = 'tf_currency_pref';
const CACHE_TTL_MS = 60 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class CurrencyService {
  private readonly currencySubject = new BehaviorSubject<SupportedCurrency>(this.readPref());
  readonly currency$ = this.currencySubject.asObservable();

  private rates: Record<SupportedCurrency, number> = { ...DEFAULT_RATES };
  updatedAt = '';
  isLive = false;

  constructor() {
    this.hydrateCache();
    void this.refreshRates();
  }

  get currency(): SupportedCurrency {
    return this.currencySubject.value;
  }

  get allRates(): Record<SupportedCurrency, number> {
    return { ...this.rates };
  }

  setCurrency(next: SupportedCurrency): void {
    this.currencySubject.next(next);
    try {
      localStorage.setItem(PREF_KEY, next);
    } catch { /* ignore */ }
  }

  cycle(): void {
    const order: SupportedCurrency[] = ['EUR', 'MAD', 'USD'];
    const idx = order.indexOf(this.currency);
    this.setCurrency(order[(idx + 1) % order.length]);
  }

  convertFromEur(amountEur: number, target: SupportedCurrency = this.currency): number {
    const rate = this.rates[target] ?? DEFAULT_RATES[target] ?? 1;
    return Math.round(amountEur * rate * 100) / 100;
  }

  format(amountEur: number, target: SupportedCurrency = this.currency): string {
    const value = this.convertFromEur(amountEur, target);
    const num = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: target === 'MAD' ? 0 : 2,
      maximumFractionDigits: target === 'MAD' ? 2 : 2
    }).format(value);
    if (target === 'MAD') return `${num} DH`;
    if (target === 'USD') return `$${num}`;
    return `${num} €`;
  }

  rateLabel(target: SupportedCurrency = this.currency): string {
    if (target === 'EUR') return '1 EUR = 1,00 EUR';
    const r = (this.rates[target] ?? DEFAULT_RATES[target]).toFixed(2);
    return target === 'MAD' ? `1 EUR ≈ ${r} DH` : `1 EUR ≈ ${r} USD`;
  }

  async refreshRates(force = false): Promise<void> {
    if (!force && this.isCacheFresh()) return;
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch('https://open.er-api.com/v6/latest/EUR', { signal: controller.signal });
      window.clearTimeout(timeout);
      if (!res.ok) return;
      const data = await res.json() as { rates?: Record<string, number> };
      const mad = data?.rates?.['MAD'];
      const usd = data?.rates?.['USD'];
      if (typeof mad === 'number' && mad > 5 && mad < 25 && typeof usd === 'number' && usd > 0.5 && usd < 2.5) {
        this.rates = { EUR: 1, MAD: mad, USD: usd };
        this.updatedAt = new Date().toISOString();
        this.isLive = true;
        const cache: CachedRates = { rates: this.rates, updatedAt: this.updatedAt, live: true };
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* ignore */ }
      }
    } catch {
      // Keep cached or reference rates cleanly when offline
    }
  }

  private hydrateCache(): void {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as CachedRates;
      if (parsed?.rates?.MAD && parsed?.rates?.USD) {
        this.rates = { EUR: 1, MAD: parsed.rates.MAD, USD: parsed.rates.USD };
        this.updatedAt = parsed.updatedAt || '';
        this.isLive = !!parsed.live;
      }
    } catch { /* ignore */ }
  }

  private isCacheFresh(): boolean {
    if (!this.updatedAt) return false;
    return Date.now() - Date.parse(this.updatedAt) < CACHE_TTL_MS;
  }

  private readPref(): SupportedCurrency {
    try {
      const v = localStorage.getItem(PREF_KEY);
      if (v === 'MAD' || v === 'USD' || v === 'EUR') return v;
    } catch { /* ignore */ }
    return 'EUR';
  }
}
