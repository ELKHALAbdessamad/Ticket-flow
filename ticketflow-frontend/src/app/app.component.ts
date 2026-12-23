import { Component, OnInit, HostListener, ElementRef, ViewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './auth/auth.service';
import { FooterComponent } from './components/footer/footer.component';
import { ChatbotComponent } from './components/chatbot/chatbot.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet, FooterComponent, ChatbotComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  title = 'TicketFlow';
  isDropdownOpen = false;
  @ViewChild('accountDropdown', { read: ElementRef }) accountDropdown?: ElementRef;

  constructor(public auth: AuthService) {}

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
      if (!clickedInside) {
        this.closeDropdown();
      }
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isDropdownOpen) {
      this.closeDropdown();
    }
  }

  async login(): Promise<void> {
    await this.auth.login();
  }

  async logout(): Promise<void> {
    this.closeDropdown();
    await this.auth.logout();
  }
}
