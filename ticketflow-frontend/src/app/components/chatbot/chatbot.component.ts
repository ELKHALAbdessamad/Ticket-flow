import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AssistantService, Message, Conversation } from '../../services/assistant.service';

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.component.html',
  styleUrl: './chatbot.component.scss'
})
export class ChatbotComponent implements OnInit {
  private readonly assistantService = inject(AssistantService);

  isOpen = false;
  conversation: Conversation | null = null;
  messages: Message[] = [];
  currentMessage = '';
  isLoading = false;
  error = '';

  suggestions = [
    'Trouver des événements',
    'Voir mes réservations',
    'Statut de ma réservation',
    'Nouvelles questions'
  ];

  ngOnInit(): void {
    this.initializeConversation();
  }

  initializeConversation(): void {
    this.assistantService.createConversation().subscribe({
      next: (conv) => {
        this.conversation = conv;
        this.messages = conv.messages;
      },
      error: (err) => {
        this.error = 'Erreur lors de l\'initialisation du chatbot';
        console.error('Init error:', err);
      }
    });
  }

  toggleChatbot(): void {
    this.isOpen = !this.isOpen;
  }

  sendMessage(): void {
    if (!this.currentMessage.trim() || !this.conversation) return;

    const userMsg = this.currentMessage;
    this.currentMessage = '';
    this.isLoading = true;
    this.error = '';

    this.assistantService.sendMessage(this.conversation.id, userMsg).subscribe({
      next: (response) => {
        this.messages = response.history;
        this.isLoading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors de l\'envoi du message';
        this.isLoading = false;
        console.error('Send error:', err);
      }
    });
  }

  sendSuggestion(suggestion: string): void {
    this.currentMessage = suggestion;
    this.sendMessage();
  }

  newConversation(): void {
    if (this.conversation) {
      this.assistantService.resetConversation(this.conversation.id).subscribe({
        next: () => {
          this.messages = [];
          this.currentMessage = '';
          this.error = '';
        },
        error: (err) => {
          this.error = 'Erreur lors de la réinitialisation';
          console.error('Reset error:', err);
        }
      });
    }
  }

  handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }
}
