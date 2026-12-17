import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { AuthService } from './auth/auth.service';
import { of } from 'rxjs';

describe('AppComponent', () => {
  let mockAuthService: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthService', ['initialize', 'login', 'logout'], {
      authenticated$: of(false),
      isAuthenticated: false,
      firstName: '',
      lastName: '',
      email: ''
    });

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: mockAuthService }
      ]
    }).compileComponents();
  });

  it('creates the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('identifies TicketFlow', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.title).toEqual('TicketFlow');
  });

  it('shows login button when not authenticated', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.nativeElement as HTMLElement;
    expect(app.querySelector('header a[href="/"]')?.textContent).toContain('TicketFlow');
    expect(app.querySelector('header button.account-link')?.textContent).toContain('Se connecter');
  });

  it('shows account dropdown when authenticated', async () => {
    Object.defineProperty(mockAuthService, 'authenticated$', { value: of(true) });
    Object.defineProperty(mockAuthService, 'isAuthenticated', { value: true });
    Object.defineProperty(mockAuthService, 'firstName', { value: 'John' });
    Object.defineProperty(mockAuthService, 'email', { value: 'john@example.com' });

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    
    const app = fixture.nativeElement as HTMLElement;
    const accountButton = app.querySelector('.account-button');
    expect(accountButton).toBeTruthy();
    expect(accountButton?.textContent).toContain('Mon compte');
  });
});
