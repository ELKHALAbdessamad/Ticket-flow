import { Component, OnInit, HostListener, ElementRef, ViewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './auth/auth.service';
import { FooterComponent } from './components/footer/footer.component';
import { ChatbotComponent } from './components/chatbot/chatbot.component';
import { NotificationBellComponent } from './components/notification-bell/notification-bell.component';
import { I18nService } from './services/i18n.service';
import { CurrencyService } from './services/currency.service';
import { FavoritesService } from './services/favorites.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet, FooterComponent, ChatbotComponent, NotificationBellComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  title = 'TicketFlow';
  isDropdownOpen = false;
  isLangMenuOpen = false;
  darkMode = this.readDarkMode();
  lang: 'FR' | 'EN' = this.readLang();
  @ViewChild('accountDropdown', { read: ElementRef }) accountDropdown?: ElementRef;
  @ViewChild('langDropdown', { read: ElementRef }) langDropdown?: ElementRef;

  constructor(
    public auth: AuthService,
    public i18n: I18nService,
    public currency: CurrencyService,
    public favorites: FavoritesService
  ) {
    this.applyTheme();
    this.i18n.setLang(this.lang === 'EN' ? 'en' : 'fr');
  }

  toggleDarkMode(): void {
    this.darkMode = !this.darkMode;
    try { localStorage.setItem('tf_dark_mode', this.darkMode ? '1' : '0'); } catch { /* ignore */ }
    this.applyTheme();
  }

  toggleLangMenu(): void {
    this.isLangMenuOpen = !this.isLangMenuOpen;
    if (this.isLangMenuOpen) this.isDropdownOpen = false;
  }

  selectLang(next: 'FR' | 'EN'): void {
    this.lang = next;
    this.i18n.setLang(next === 'EN' ? 'en' : 'fr');
    try { localStorage.setItem('tf_lang', next); } catch { /* ignore */ }
    document.documentElement.lang = next.toLowerCase();
    this.isLangMenuOpen = false;
  }

  toggleLang(): void {
    this.selectLang(this.lang === 'FR' ? 'EN' : 'FR');
  }

  private applyTheme(): void {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', this.darkMode ? 'dark' : 'light');
  }

  private readDarkMode(): boolean {
    try { return localStorage.getItem('tf_dark_mode') === '1'; } catch { return false; }
  }

  private readLang(): 'FR' | 'EN' {
    try { return localStorage.getItem('tf_lang') === 'EN' ? 'EN' : 'FR'; } catch { return 'FR'; }
  }

  async ngOnInit(): Promise<void> {
    await this.auth.initialize();
  }

  get userDisplayName(): string {
    const first = this.auth.firstName;
    const last = this.auth.lastName;
    if (first && last) return `${first} ${last}`;
    if (first) return first;
    return this.auth.email || 'Utilisateur';
  }

  toggleDropdown(): void {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  closeDropdown(): void {
    this.isDropdownOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isDropdownOpen && this.accountDropdown) {
      const clickedInside = this.accountDropdown.nativeElement.contains(event.target);
      if (!clickedInside) this.closeDropdown();
    }
    if (this.isLangMenuOpen && this.langDropdown) {
      const clickedInside = this.langDropdown.nativeElement.contains(event.target);
      if (!clickedInside) this.isLangMenuOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isDropdownOpen) this.closeDropdown();
    if (this.isLangMenuOpen) this.isLangMenuOpen = false;
  }

  async login(): Promise<void> {
    await this.auth.login();
  }

  async logout(): Promise<void> {
    this.closeDropdown();
    await this.auth.logout();
  }
}
