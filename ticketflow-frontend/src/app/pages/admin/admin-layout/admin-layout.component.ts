import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  available: boolean;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss']
})
export class AdminLayoutComponent {
  sidebarOpen = true;

  navItems: NavItem[] = [
    { label: 'Tableau de bord', route: '/administration', icon: '📊', available: true },
    { label: 'Utilisateurs', route: '/administration/utilisateurs', icon: '👥', available: false },
    { label: 'Événements', route: '/administration/evenements', icon: '🎭', available: true },
    { label: 'Catégories', route: '/administration/categories', icon: '📂', available: true },
    { label: 'Lieux', route: '/administration/lieux', icon: '📍', available: true },
    { label: 'Réservations', route: '/administration/reservations', icon: '📋', available: false },
    { label: 'Supervision', route: '/administration/supervision', icon: '⚙️', available: false },
    { label: 'Journal d\'audit', route: '/administration/audit', icon: '📜', available: false },
  ];

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  backToSite() {
    window.location.href = '/';
  }

  getNavItemClass(item: NavItem): string {
    return !item.available ? 'disabled' : '';
  }
}
