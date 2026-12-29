import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface Conversation {
  id: string;
  userId: string;
  messages: Message[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatRequest {
  conversationId: string;
  message: string;
}

export interface ChatResponse {
  conversationId: string;
  message: Message;
  history: Message[];
}

@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/assistant`;

  createConversation(): Observable<Conversation> {
    return this.http.post<Conversation>(`${this.apiUrl}/conversations`, {});
  }

  sendMessage(conversationId: string, message: string): Observable<ChatResponse> {
    const request: ChatRequest = { conversationId, message };
    return this.http.post<ChatResponse>(
      `${this.apiUrl}/conversations/${conversationId}/messages`,
      request
    );
  }

  getConversation(conversationId: string): Observable<Conversation> {
    return this.http.get<Conversation>(
      `${this.apiUrl}/conversations/${conversationId}`
    );
  }

  resetConversation(conversationId: string): Observable<void> {
    return this.http.post<void>(
      `${this.apiUrl}/conversations/${conversationId}/reset`,
      {}
    );
  }
}
