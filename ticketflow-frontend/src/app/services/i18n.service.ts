import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type AppLang = 'fr' | 'en';

const DICT: Record<AppLang, Record<string, string>> = {
  fr: {
    events: 'Événements',
    agenda: 'Agenda',
    map: 'Carte',
    favorites: 'Favoris',
    bookings: 'Réservations',
    tickets: 'Billets',
    help: 'Aide',
    support: 'Support',
    dashboard: 'Tableau de bord',
    entryControl: 'Contrôle des entrées',
    account: 'Mon compte',
    profile: 'Mon profil',
    security: 'Sécurité',
    login: 'Se connecter',
    logout: 'Se déconnecter',
    about: 'À propos',
    privacy: 'Confidentialité',
    terms: 'Conditions',
    contact: 'Contact'
  },
  en: {
    events: 'Events',
    agenda: 'Calendar',
    map: 'Map',
    favorites: 'Favorites',
    bookings: 'Bookings',
    tickets: 'Tickets',
    help: 'Help',
    support: 'Support',
    dashboard: 'Dashboard',
    entryControl: 'Entry control',
    account: 'Account',
    profile: 'Profile',
    security: 'Security',
    login: 'Sign in',
    logout: 'Sign out',
    about: 'About',
    privacy: 'Privacy',
    terms: 'Terms',
    contact: 'Contact'
  }
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly langSubject = new BehaviorSubject<AppLang>(this.readInitial());
  readonly lang$ = this.langSubject.asObservable();

  get lang(): AppLang {
    return this.langSubject.value;
  }

  toggle(): void {
    this.setLang(this.lang === 'fr' ? 'en' : 'fr');
  }

  setLang(lang: AppLang): void {
    this.langSubject.next(lang);
    try {
      localStorage.setItem('tf_lang', lang);
      document.documentElement.lang = lang;
    } catch {}
  }

  t(key: string): string {
    return DICT[this.lang][key] ?? DICT.fr[key] ?? key;
  }

  private readInitial(): AppLang {
    try {
      return localStorage.getItem('tf_lang') === 'en' ? 'en' : 'fr';
    } catch {
      return 'fr';
    }
  }
}
