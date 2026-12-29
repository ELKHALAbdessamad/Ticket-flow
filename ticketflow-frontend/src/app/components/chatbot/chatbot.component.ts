import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AssistantService, Message, Conversation } from '../../services/assistant.service';
import { AuthService } from '../../auth/auth.service';

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './chatbot.component.html',
  styleUrl: './chatbot.component.scss'
})
export class ChatbotComponent {
  private readonly assistantService = inject(AssistantService);
  readonly auth = inject(AuthService);

  @ViewChild('messagesList') messagesList?: ElementRef<HTMLDivElement>;

  isOpen = false;
  conversation: Conversation | null = null;
  messages: Message[] = [];
  currentMessage = '';
  isLoading = false;
  isInitializing = false;
  serviceUnavailable = false;
  error = '';

  suggestions = [
    'Donne-moi les dates des événements',
    'Quels sont les tarifs disponibles ?',
    'Voir mes réservations',
    'Comment télécharger mon billet PDF ?'
  ];

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen) {
      this.isOpen = false;
    }
  }

  toggleChatbot(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen && this.auth.isAuthenticated && !this.conversation && !this.isInitializing) {
      this.initializeConversation();
    }
  }

  initializeConversation(): void {
    if (!this.auth.isAuthenticated) {
      return;
    }
    this.isInitializing = true;
    this.serviceUnavailable = false;
    this.error = '';

    this.assistantService.createConversation().subscribe({
      next: (conv) => {
        this.conversation = conv;
        this.messages = conv.messages ?? [];
        this.isInitializing = false;
        this.scrollToBottom();
      },
      error: (err) => {
        this.isInitializing = false;
        if (err?.status === 0 || err?.status === 404 || err?.status === 502 || err?.status === 503) {
          this.serviceUnavailable = true;
          this.error = 'L’assistant TicketFlow est momentanément indisponible. Vous pouvez utiliser les raccourcis ci-dessous.';
        } else if (err?.status === 401) {
          this.error = 'Votre session a expiré. Reconnectez-vous pour utiliser l’assistant.';
        } else {
          this.error = 'Impossible de démarrer la conversation pour le moment.';
        }
      }
    });
  }

  sendMessage(): void {
    const trimmed = this.currentMessage.trim();
    if (!trimmed || !this.conversation || this.isLoading) return;

    const optimisticUserMsg: Message = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString()
    };

    this.messages = [...this.messages, optimisticUserMsg];
    this.currentMessage = '';
    this.isLoading = true;
    this.error = '';
    this.scrollToBottom();

    this.assistantService.sendMessage(this.conversation.id, trimmed).subscribe({
      next: (response) => {
        this.messages = response.history;
        this.isLoading = false;
        this.scrollToBottom();
      },
      error: (err) => {
        this.isLoading = false;
        if (err?.status === 0 || err?.status === 502 || err?.status === 503) {
          this.serviceUnavailable = true;
          this.error = 'Le service assistant ne répond pas pour le moment.';
        } else {
          this.error = 'Impossible d’envoyer votre message. Réessayez dans un instant.';
        }
      }
    });
  }

  sendSuggestion(suggestion: string): void {
    this.currentMessage = suggestion;
    this.sendMessage();
  }

  newConversation(): void {
    if (!this.conversation) {
      this.initializeConversation();
      return;
    }
    this.assistantService.resetConversation(this.conversation.id).subscribe({
      next: () => {
        this.messages = [];
        this.currentMessage = '';
        this.error = '';
      },
      error: () => {
        this.error = 'Impossible de réinitialiser la conversation.';
      }
    });
  }

  handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  extractLinks(text: string): { label: string; route: string }[] {
    if (!text) return [];
    const found = new Map<string, string>();
    const matches = text.match(/\/(?:events\/\d+|evenements|agenda|reservations|billets|compte|controle-entrees)/g) ?? [];
    for (const route of matches) {
      if (route.startsWith('/events/')) {
        found.set(route, `Voir l’événement #${route.split('/')[2]}`);
      } else if (route === '/evenements') {
        found.set(route, 'Catalogue');
      } else if (route === '/agenda') {
        found.set(route, 'Agenda');
      } else if (route === '/reservations') {
        found.set(route, 'Mes réservations');
      } else if (route === '/billets') {
        found.set(route, 'Mes billets');
      } else if (route === '/compte') {
        found.set(route, 'Mon profil');
      } else if (route === '/controle-entrees') {
        found.set(route, 'Contrôle d’entrée');
      }
    }
    return Array.from(found.entries()).map(([route, label]) => ({ route, label }));
  }

  login(): void {
    this.auth.login(window.location.pathname + window.location.search);
  }

  private scrollToBottom(): void {
    window.setTimeout(() => {
      const el = this.messagesList?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 0);
  }
}
