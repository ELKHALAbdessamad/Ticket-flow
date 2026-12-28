import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { environment } from '../../../environments/environment';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  kind: string;
  timestamp?: string;
  actionUrl: string;
  actionLabel: string;
  read?: boolean;
}

interface ApiNotificationItem {
  id: number;
  bookingId: number;
  kind: string;
  title: string;
  message: string;
  status: string;
  timestamp: string;
  actionUrl: string;
  actionLabel: string;
}

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="notif-wrapper" #notifRoot>
      <button
        type="button"
        class="notif-trigger"
        (click)="toggle()"
        [attr.aria-expanded]="isOpen"
        aria-haspopup="true"
        [attr.aria-label]="unreadCount > 0 ? 'Notifications (' + unreadCount + ' non lues)' : 'Notifications'">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        @if (unreadCount > 0) {
          <span class="notif-badge" aria-hidden="true">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
        }
      </button>

      @if (isOpen) {
        <section class="notif-panel" role="dialog" aria-label="Centre de notifications">
          <header class="notif-head">
            <div>
              <strong>Notifications</strong>
              <span class="notif-sub">{{ roleLabel }}</span>
            </div>
            @if (unreadCount > 0) {
              <button type="button" class="mark-all-btn" (click)="markAllRead()">Tout lire</button>
            }
          </header>

          @if (loading) {
            <p class="notif-state" role="status">Actualisation…</p>
          } @else if (items.length === 0) {
            <p class="notif-state">Aucune notification pour le moment.</p>
          } @else {
            <ul class="notif-list">
              @for (item of items; track item.id) {
                <li [class.unread]="!readIds.has(item.id)">
                  <div class="item-top">
                    <span class="item-title">{{ item.title }}</span>
                    @if (item.timestamp) {
                      <time>{{ item.timestamp | date:'dd/MM HH:mm' }}</time>
                    }
                  </div>
                  <p class="item-msg">{{ item.message }}</p>
                  <a
                    [routerLink]="item.actionUrl.split('?')[0]"
                    [queryParams]="parseQueryParams(item.actionUrl)"
                    class="item-link"
                    (click)="openItem(item)">
                    {{ item.actionLabel }} →
                  </a>
                </li>
              }
            </ul>
          }

          <footer class="notif-foot">
            @for (link of quickLinks; track link.url) {
              <a [routerLink]="link.url" (click)="isOpen = false">{{ link.label }}</a>
            }
          </footer>
        </section>
      }
    </div>
  `,
  styles: [`
    .notif-wrapper { position: relative; display: inline-flex; align-items: center; }
    .notif-trigger {
      position: relative;
      display: inline-grid;
      place-items: center;
      width: 38px;
      height: 38px;
      padding: 0;
      border-radius: 50%;
      border: 1px solid var(--border-color, #e5dde2);
      background: var(--bg-primary, #fff);
      color: var(--text-primary, #1b1120);
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease;
    }
    .notif-trigger:hover {
      background: var(--bg-hover, #f5f0f3);
      border-color: var(--control-border, #c5b8c2);
    }
    .notif-badge {
      position: absolute;
      top: -3px;
      right: -3px;
      min-width: 17px;
      height: 17px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--primary-color, #861b5a);
      color: #fff;
      font-size: 10px;
      font-weight: 750;
      line-height: 17px;
      text-align: center;
      font-variant-numeric: tabular-nums;
      border: 2px solid #fff;
    }
    .notif-panel {
      position: absolute;
      top: calc(100% + 10px);
      right: 0;
      width: min(350px, calc(100vw - 1.5rem));
      background: #fff;
      border: 1px solid var(--border-color, #e5dde2);
      border-radius: var(--radius-md, 10px);
      box-shadow: var(--shadow-lg, 0 14px 36px rgba(27, 17, 32, .12));
      overflow: hidden;
      z-index: 1200;
    }
    .notif-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: .75rem;
      padding: .85rem 1rem;
      background: var(--bg-secondary, #f9f7f8);
      border-bottom: 1px solid var(--border-subtle, #ece5ea);
    }
    .notif-head strong { display: block; font-size: .92rem; color: var(--plum, #1b1120); }
    .notif-sub { display: block; font-size: .74rem; color: var(--text-secondary, #5f5361); }
    .mark-all-btn {
      border: 0;
      background: transparent;
      color: var(--primary-color, #861b5a);
      font: inherit;
      font-size: .78rem;
      font-weight: 650;
      cursor: pointer;
      padding: .2rem .35rem;
    }
    .mark-all-btn:hover { text-decoration: underline; }
    .notif-state {
      margin: 0;
      padding: 1.4rem 1rem;
      text-align: center;
      font-size: .86rem;
      color: var(--text-secondary, #5f5361);
    }
    .notif-list {
      list-style: none;
      margin: 0;
      padding: 0;
      max-height: 320px;
      overflow-y: auto;
    }
    .notif-list li {
      padding: .8rem 1rem;
      border-bottom: 1px solid var(--border-subtle, #ece5ea);
      display: grid;
      gap: .25rem;
    }
    .notif-list li:last-child { border-bottom: 0; }
    .notif-list li.unread {
      background: var(--bg-tint, #f4ecf1);
      border-left: 3px solid var(--primary-color, #861b5a);
      padding-left: calc(1rem - 3px);
    }
    .item-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: .5rem;
    }
    .item-title { font-size: .86rem; font-weight: 700; color: var(--plum, #1b1120); }
    .item-top time { font-size: .72rem; color: var(--text-secondary, #5f5361); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .item-msg { margin: 0; font-size: .82rem; color: var(--text-secondary, #5f5361); line-height: 1.42; }
    .item-link {
      justify-self: start;
      margin-top: .15rem;
      font-size: .8rem;
      font-weight: 650;
      color: var(--primary-color, #861b5a);
      text-decoration: none;
    }
    .item-link:hover { text-decoration: underline; }
    .notif-foot {
      display: flex;
      flex-wrap: wrap;
      gap: .4rem .9rem;
      padding: .7rem 1rem;
      background: var(--bg-secondary, #f9f7f8);
      border-top: 1px solid var(--border-subtle, #ece5ea);
    }
    .notif-foot a {
      font-size: .78rem;
      font-weight: 650;
      color: var(--plum, #1b1120);
      text-decoration: none;
    }
    .notif-foot a:hover { color: var(--primary-color, #861b5a); }
  `]
})
export class NotificationBellComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);

  @ViewChild('notifRoot', { read: ElementRef }) notifRoot?: ElementRef<HTMLElement>;

  isOpen = false;
  loading = false;
  items: NotificationItem[] = [];
  readIds = new Set<string>();

  get roleLabel(): string {
    switch (this.auth.workspace) {
      case 'ADMIN': return 'Administration';
      case 'ORGANIZER': return 'Organisateur';
      case 'ENTRY_AGENT': return 'Agent d’entrée';
      case 'SUPPORT': return 'Support client';
      default: return 'Espace client';
    }
  }

  get quickLinks(): { label: string; url: string }[] {
    switch (this.auth.workspace) {
      case 'ADMIN':
        return [
          { label: 'Supervision', url: '/administration/supervision' },
          { label: 'Audit', url: '/administration/audit' },
          { label: 'Utilisateurs', url: '/administration/utilisateurs' }
        ];
      case 'ORGANIZER':
        return [
          { label: 'Mes événements', url: '/organizer/my-events' },
          { label: 'Contrôle entrées', url: '/controle-entrees' },
          { label: 'Statistiques', url: '/organizer/statistics' }
        ];
      case 'ENTRY_AGENT':
        return [{ label: 'Contrôle des entrées', url: '/controle-entrees' }];
      case 'SUPPORT':
        return [{ label: 'Tableau Support', url: '/support' }];
      default:
        return [
          { label: 'Mes billets', url: '/billets' },
          { label: 'Mes réservations', url: '/reservations' },
          { label: 'Catalogue', url: '/evenements' }
        ];
    }
  }

  get unreadCount(): number {
    return this.items.filter(item => !this.readIds.has(item.id)).length;
  }

  private get storageKey(): string {
    return `tf_notif_read_${this.auth.email || this.auth.workspace || 'anon'}`;
  }

  ngOnInit(): void {
    this.loadReadIds();
    this.loadNotifications();
  }

  toggle(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.loadNotifications();
    }
  }

  openItem(item: NotificationItem): void {
    this.readIds.add(item.id);
    this.saveReadIds();
    this.isOpen = false;
  }

  markAllRead(): void {
    this.items.forEach(item => this.readIds.add(item.id));
    this.saveReadIds();
  }

  parseQueryParams(url: string): Record<string, string> | null {
    const idx = url.indexOf('?');
    if (idx === -1) return null;
    const params: Record<string, string> = {};
    new URLSearchParams(url.slice(idx + 1)).forEach((value, key) => {
      params[key] = value;
    });
    return params;
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: MouseEvent): void {
    if (this.isOpen && this.notifRoot && !this.notifRoot.nativeElement.contains(event.target as Node)) {
      this.isOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEsc(): void {
    if (this.isOpen) {
      this.isOpen = false;
    }
  }

  private loadNotifications(): void {
    if (this.auth.workspace !== 'CUSTOMER') {
      this.items = this.buildRoleShortcuts();
      return;
    }
    this.loading = true;
    this.http.get<ApiNotificationItem[]>(`${environment.apiUrl}/api/v1/notifications/me`).subscribe({
      next: rows => {
        this.loading = false;
        this.items = rows.map(row => ({
          id: `api-${row.id}`,
          title: row.title,
          message: row.message,
          kind: row.kind,
          timestamp: row.timestamp,
          actionUrl: row.actionUrl,
          actionLabel: row.actionLabel
        }));
      },
      error: () => {
        this.loading = false;
        this.items = [
          {
            id: 'fallback-tickets',
            title: 'Vos billets TicketFlow',
            message: 'Retrouvez vos billets PDF et passes de groupe à tout moment.',
            kind: 'SHORTCUT',
            actionUrl: '/billets',
            actionLabel: 'Ouvrir mes billets'
          },
          {
            id: 'fallback-bookings',
            title: 'Suivi de vos réservations',
            message: 'Consultez l’état de vos commandes et paiements.',
            kind: 'SHORTCUT',
            actionUrl: '/reservations',
            actionLabel: 'Voir mes réservations'
          }
        ];
      }
    });
  }

  private buildRoleShortcuts(): NotificationItem[] {
    if (this.auth.workspace === 'ADMIN') {
      return [
        {
          id: 'adm-overview',
          title: 'Rapprochement des revenus',
          message: 'Vérifiez les écarts réservations / paiements sur le tableau de bord.',
          kind: 'ADMIN',
          actionUrl: '/administration',
          actionLabel: 'Ouvrir le tableau de bord'
        },
        {
          id: 'adm-users',
          title: 'Gestion des comptes',
          message: 'Créez ou gérez les comptes Organisateur, Admin et Agent d’entrée.',
          kind: 'ADMIN',
          actionUrl: '/administration/utilisateurs',
          actionLabel: 'Gérer les utilisateurs'
        }
      ];
    }
    if (this.auth.workspace === 'ORGANIZER') {
      return [
        {
          id: 'org-entry',
          title: 'Contrôle d’entrée & agents',
          message: 'Suivez les entrées en direct et gérez les agents affectés à vos événements.',
          kind: 'ORGANIZER',
          actionUrl: '/controle-entrees',
          actionLabel: 'Ouvrir le contrôle'
        },
        {
          id: 'org-events',
          title: 'Vos événements',
          message: 'Consultez vos brouillons, publications et capacités restantes.',
          kind: 'ORGANIZER',
          actionUrl: '/organizer/my-events',
          actionLabel: 'Voir mes événements'
        }
      ];
    }
    return [
      {
        id: 'agent-scan',
        title: 'Poste de contrôle prêt',
        message: 'Sélectionnez votre événement actif pour vérifier et valider les entrées par code.',
        kind: 'AGENT',
        actionUrl: '/controle-entrees',
        actionLabel: 'Contrôler les entrées'
      }
    ];
  }

  private loadReadIds(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      this.readIds = new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      this.readIds = new Set();
    }
  }

  private saveReadIds(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([...this.readIds].slice(-100)));
    } catch {
      // ignore storage errors
    }
  }
}
