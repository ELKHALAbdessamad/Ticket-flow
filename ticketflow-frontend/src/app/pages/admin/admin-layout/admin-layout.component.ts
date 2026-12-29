import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface NavItem {
  label: string;
  route: string;
  icon: 'dashboard' | 'users' | 'events' | 'categories' | 'venues' | 'supervision' | 'audit';
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss']
})
export class AdminLayoutComponent {
  private readonly router = inject(Router);
  sidebarOpen = true;
  mobileOpen = false;

  navItems: NavItem[] = [
    { label: 'Tableau de bord', route: '/administration', icon: 'dashboard' },
    { label: 'Utilisateurs', route: '/administration/utilisateurs', icon: 'users' },
    { label: 'Événements', route: '/administration/evenements', icon: 'events' },
    { label: 'Modération', route: '/administration/moderation', icon: 'audit' },
    { label: 'Catégories', route: '/administration/categories', icon: 'categories' },
    { label: 'Lieux', route: '/administration/lieux', icon: 'venues' },
    { label: 'Supervision', route: '/administration/supervision', icon: 'supervision' },
    { label: 'Journal d’audit', route: '/administration/audit', icon: 'audit' },
  ];

  toggleSidebar(): void {
    if (window.matchMedia('(max-width: 768px)').matches) {
      this.mobileOpen = !this.mobileOpen;
    } else {
      this.sidebarOpen = !this.sidebarOpen;
    }
  }

  closeMobile(): void {
    this.mobileOpen = false;
  }

  backToSite(): void {
    void this.router.navigateByUrl('/');
  }
}
