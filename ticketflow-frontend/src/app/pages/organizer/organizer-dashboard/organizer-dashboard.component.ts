import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Event } from '../../../models/event.model';
import { EventService } from '../../../services/event.service';

interface DiagnosticAlert {
  level: 'warn' | 'info' | 'ok';
  title: string;
  detail: string;
  linkLabel: string;
  link: string;
}

@Component({
  selector: 'app-organizer-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './organizer-dashboard.component.html',
  styleUrls: ['./organizer-dashboard.component.scss']
})
export class OrganizerDashboardComponent implements OnInit {
  private readonly eventService = inject(EventService);

  loading = false;
  error: string | null = null;
  events: Event[] = [];
  totalEvents = 0;

  publishedCount = 0;
  draftCount = 0;
  closedCount = 0;
  cancelledCount = 0;
  totalOfferedCapacity = 0;
  upcomingSoonCount = 0;
  noTiersCount = 0;
  alerts: DiagnosticAlert[] = [];
  attentionEvents: Event[] = [];

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.error = null;
    this.loading = true;
    this.eventService.getMyEvents(0, 100).subscribe({
      next: page => {
        const list = (page.content ?? []) as Event[];
        this.events = list;
        this.totalEvents = page.totalElements ?? list.length;
        this.computeDiagnostics(list);
        this.loading = false;
      },
      error: () => {
        this.error = 'Impossible de charger les indicateurs de votre compte organisateur.';
        this.loading = false;
      }
    });
  }

  refresh(): void {
    this.loadDashboard();
  }

  get publicationRate(): number {
    if (!this.totalEvents) return 0;
    return Math.round((this.publishedCount * 100) / this.totalEvents);
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      PUBLISHED: 'Publié',
      DRAFT: 'Brouillon',
      CLOSED: 'Clôturé',
      CANCELLED: 'Annulé'
    };
    return map[status] ?? status;
  }

  private computeDiagnostics(list: Event[]): void {
    const now = Date.now();
    const in30Days = now + 30 * 86_400_000;

    this.publishedCount = list.filter(e => e.status === 'PUBLISHED').length;
    this.draftCount = list.filter(e => e.status === 'DRAFT').length;
    this.closedCount = list.filter(e => e.status === 'CLOSED').length;
    this.cancelledCount = list.filter(e => e.status === 'CANCELLED').length;
    this.totalOfferedCapacity = list.reduce(
      (sum, e) => sum + (e.ticketTiers ?? []).reduce((ts, t) => ts + (t.quantity || 0), 0), 0);
    this.upcomingSoonCount = list.filter(e => {
      const t = Date.parse(e.startDateTime);
      return e.status === 'PUBLISHED' && t >= now && t <= in30Days;
    }).length;
    this.noTiersCount = list.filter(e => !e.ticketTiers || e.ticketTiers.length === 0).length;

    const alerts: DiagnosticAlert[] = [];
    if (this.draftCount > 0) {
      alerts.push({
        level: 'warn',
        title: `${this.draftCount} brouillon${this.draftCount > 1 ? 's' : ''} en attente de publication`,
        detail: 'Relisez vos tarifs et périodes de vente avant mise en ligne pour ouvrir les réservations.',
        linkLabel: 'Gérer les brouillons',
        link: '/organizer/my-events'
      });
    }
    if (this.noTiersCount > 0) {
      alerts.push({
        level: 'warn',
        title: `${this.noTiersCount} événement${this.noTiersCount > 1 ? 's' : ''} sans tarif configuré`,
        detail: 'Un événement sans offre de billets ne peut pas recevoir de commandes.',
        linkLabel: 'Compléter les tarifs',
        link: '/organizer/my-events'
      });
    }
    if (this.upcomingSoonCount > 0) {
      alerts.push({
        level: 'info',
        title: `${this.upcomingSoonCount} événement${this.upcomingSoonCount > 1 ? 's' : ''} publié${this.upcomingSoonCount > 1 ? 's' : ''} dans les 30 prochains jours`,
        detail: 'Vérifiez l’affectation de vos Agents d’entrée et testez votre poste de contrôle.',
        linkLabel: 'Contrôle des entrées',
        link: '/controle-entrees'
      });
    }
    if (this.publishedCount > 0 && alerts.length === 0) {
      alerts.push({
        level: 'ok',
        title: 'Votre catalogue organisateur est sain',
        detail: 'Tous vos événements actifs disposent de tarifs. Suivez vos ventes depuis la page Statistiques.',
        linkLabel: 'Voir les statistiques',
        link: '/organizer/statistics'
      });
    }
    this.alerts = alerts;

    // Show ONLY top 5 actionable items instead of dumping the whole catalog
    const drafts = list.filter(e => e.status === 'DRAFT');
    const upcoming = list
      .filter(e => e.status === 'PUBLISHED' && Date.parse(e.startDateTime) >= now)
      .sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime));
    this.attentionEvents = [...upcoming, ...drafts].slice(0, 5);
  }
}
