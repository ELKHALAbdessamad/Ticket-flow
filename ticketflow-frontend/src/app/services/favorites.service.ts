import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly storageKey = 'tf_favorite_events';
  private ids = new Set<number>(this.load());

  has(eventId: number): boolean {
    return this.ids.has(eventId);
  }

  toggle(eventId: number): boolean {
    if (this.ids.has(eventId)) {
      this.ids.delete(eventId);
    } else {
      this.ids.add(eventId);
    }
    this.save();
    return this.ids.has(eventId);
  }

  get size(): number {
    return this.ids.size;
  }

  getAll(): number[] {
    return [...this.ids];
  }

  private load(): number[] {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is number => typeof v === 'number') : [];
    } catch {
      return [];
    }
  }

  private save(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([...this.ids]));
    } catch {
      // ignore storage errors
    }
  }
}
