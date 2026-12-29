import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';

type InfoSlug = 'a-propos' | 'contact' | 'conditions' | 'confidentialite';

interface InfoSection {
  heading: string;
  body: string;
  bullets?: string[];
}

interface InfoContent {
  eyebrow: string;
  title: string;
  lead: string;
  sections: InfoSection[];
  ctaLabel?: string;
  ctaLink?: string;
}

const PAGES: Record<InfoSlug, InfoContent> = {
  'a-propos': {
    eyebrow: 'LA PLATEFORME',
    title: 'À propos de TicketFlow',
    lead: 'TicketFlow réunit la billetterie en ligne, la génération de billets PDF officiels et le contrôle d’accès par QR code unique au sein d’une architecture microservices sécurisée.',
    sections: [
      {
        heading: 'Une expérience pensée pour chaque acteur',
        body: 'Chaque profil dispose d’un espace dédié respectant le principe du moindre privilège :',
        bullets: [
          'Clients : catalogue, agenda mensuel, favoris, paiement simulé, billets PDF verticaux, reçus A4 et espace d’aide.',
          'Organisateurs : création et duplication d’événements, tarifs et capacités, statistiques globales et par événement, suivi des réservations.',
          'Agents d’entrée : console dédiée au contrôle par code ou QR code (individuel ou groupe) avec jauge en direct.',
          'Support client : gestion des incidents et diagnostic des billets avec e-mail masqué, sans accès financier.',
          'Administrateurs : gouvernance Keycloak, référentiels (lieux/catégories), supervision des services et journal d’audit.'
        ]
      },
      {
        heading: 'Sécurité & fiabilité',
        body: 'L’authentification repose sur Keycloak (OpenID Connect, OAuth2 / PKCE S256). Les validations d’entrée sont transactionnelles, idempotentes et tracées, afin qu’un billet ne puisse jamais être utilisé deux fois.'
      }
    ],
    ctaLabel: 'Explorer le catalogue',
    ctaLink: '/evenements'
  },
  contact: {
    eyebrow: 'ASSISTANCE',
    title: 'Contacter TicketFlow',
    lead: 'Une question sur un billet PDF, un accès le jour J ou la publication de votre événement ? Notre équipe vous accompagne.',
    sections: [
      {
        heading: 'Support client (clients connectés)',
        body: 'Pour un suivi rapide et tracé lié à une réservation ou un billet, ouvrez directement une demande depuis votre espace d’aide. Notre équipe Support traite les dossiers sans accéder à vos données bancaires.'
      },
      {
        heading: 'Coordonnées générales',
        body: 'Vous pouvez également nous joindre par e-mail pour toute demande commerciale ou partenariat :',
        bullets: [
          'E-mail général : contact@ticketflow.ma',
          'Horaires de réponse : du lundi au samedi, de 9h00 à 19h00',
          'Urgences Jour J : utilisez la référence TKT-… ou GRP-… figurant sur votre billet'
        ]
      }
    ],
    ctaLabel: 'Ouvrir l’espace d’aide',
    ctaLink: '/aide'
  },
  conditions: {
    eyebrow: 'INFORMATIONS LÉGALES',
    title: 'Conditions générales d’utilisation',
    lead: 'Les présentes conditions encadrent la création de compte, la réservation de billets et l’accès aux événements via la plateforme TicketFlow.',
    sections: [
      {
        heading: '1. Comptes & rôles',
        body: 'L’inscription publique est réservée aux comptes clients. Les comptes organisateurs, agents d’entrée, support et administrateurs sont attribués exclusivement par les responsables autorisés via Keycloak.'
      },
      {
        heading: '2. Billets & validité à l’entrée',
        body: 'Chaque billet comporte un identifiant unique et un QR code officiel. Les passes de groupe (GRP-…) permettent une validation individuelle ou totale dans la limite exacte des places achetées.'
      },
      {
        heading: '3. Annulations',
        body: 'Lorsqu’une réservation éligible est annulée depuis /reservations, les billets associés sont immédiatement invalidés pour le contrôle d’accès.'
      }
    ],
    ctaLabel: 'Voir l’agenda',
    ctaLink: '/agenda'
  },
  confidentialite: {
    eyebrow: 'PROTECTION DES DONNÉES',
    title: 'Politique de confidentialité',
    lead: 'TicketFlow applique le principe de minimisation des données : chaque service et chaque acteur ne consulte que les informations strictement nécessaires à sa mission.',
    sections: [
      {
        heading: 'Données collectées',
        body: 'Nous traitons uniquement votre identité de connexion (nom, prénom, e-mail vérifié via Keycloak), vos réservations, vos billets et vos préférences de rappel (J-1 / H-2). Les mots de passe ne sont jamais stockés ni visibles dans l’application Angular.'
      },
      {
        heading: 'Protection des contrôles d’accès',
        body: 'Les agents d’entrée valident uniquement la validité du billet et le nombre de places restantes. Le support client consulte une adresse e-mail masquée sans payload QR brut ni montant financier.'
      },
      {
        heading: 'Vos droits',
        body: 'Vous pouvez consulter, compléter ou demander la mise à jour de votre profil à tout moment depuis votre page Mon compte.'
      }
    ],
    ctaLabel: 'Accéder à mon compte',
    ctaLink: '/compte'
  }
};

@Component({
  selector: 'app-info-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main id="main-content" class="info-page container" tabindex="-1">
      <header class="info-head">
        <p class="eyebrow">{{ content.eyebrow }}</p>
        <h1>{{ content.title }}</h1>
        <p class="lead">{{ content.lead }}</p>
      </header>

      <div class="info-grid">
        @for (section of content.sections; track section.heading) {
          <section class="info-card surface">
            <h2>{{ section.heading }}</h2>
            <p>{{ section.body }}</p>
            @if (section.bullets?.length) {
              <ul>
                @for (item of section.bullets; track item) {
                  <li>{{ item }}</li>
                }
              </ul>
            }
          </section>
        }
      </div>

      <div class="info-actions">
        @if (content.ctaLink && content.ctaLabel) {
          <a class="btn btn-primary" [routerLink]="content.ctaLink">{{ content.ctaLabel }} →</a>
        }
        @if (content.ctaLink !== '/evenements') {
          <a class="btn btn-secondary" routerLink="/evenements">Retour au catalogue</a>
        }
      </div>
    </main>
  `,
  styles: [`
    .info-page { padding-block: clamp(2rem, 5vw, 3.75rem); max-width: 920px; }
    .info-head { margin-bottom: 2rem; display: grid; gap: .6rem; }
    .eyebrow { margin: 0; font-size: .74rem; font-weight: 760; letter-spacing: .12em; color: var(--primary-color); text-transform: uppercase; }
    h1 { margin: 0; font-size: clamp(1.9rem, 4vw, 2.7rem); line-height: 1.1; letter-spacing: -.03em; color: var(--heading-color); }
    .lead { margin: 0; font-size: 1.04rem; line-height: 1.6; color: var(--text-secondary); max-width: 68ch; }
    .info-grid { display: grid; gap: 1.1rem; }
    .info-card { padding: 1.45rem 1.55rem; border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-primary); }
    .info-card h2 { margin: 0 0 .5rem; font-size: 1.15rem; color: var(--heading-color); }
    .info-card p { margin: 0; font-size: .95rem; line-height: 1.6; color: var(--text-secondary); }
    .info-card ul { margin: .75rem 0 0; padding-left: 1.2rem; display: grid; gap: .45rem; font-size: .93rem; line-height: 1.5; color: var(--text-primary); }
    .info-actions { margin-top: 1.75rem; display: flex; flex-wrap: wrap; gap: .75rem; }
    .btn { display: inline-flex; align-items: center; min-height: 42px; padding: 0 1.15rem; border-radius: var(--radius-sm); font-weight: 650; text-decoration: none; font-size: .9rem; }
    .btn-primary { background: var(--primary-color); color: #fff; }
    .btn-primary:hover { background: var(--primary-hover); }
    .btn-secondary { border: 1px solid var(--border-color); color: var(--text-primary); background: var(--bg-primary); }
    .btn-secondary:hover { background: var(--bg-hover); }
  `]
})
export class InfoPageComponent {
  private readonly route = inject(ActivatedRoute);
  readonly slug = (this.route.snapshot.data['slug'] as InfoSlug) ?? 'a-propos';
  readonly content = PAGES[this.slug] ?? PAGES['a-propos'];
}
