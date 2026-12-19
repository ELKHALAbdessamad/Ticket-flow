import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { EventService } from '../../../services/event.service';

interface Event {
  id?: number;
  title: string;
  description: string;
  categoryId: number;
  venueId: number;
  startDate: string;
  endDate: string;
  capacity: number;
  imageUrl?: string;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED' | 'ARCHIVED';
  ticketTiers?: TicketTier[];
}

interface TicketTier {
  id?: number;
  name: string;
  description?: string;
  price: number;
  quantity: number;
  quantityAvailable?: number;
}

interface Category {
  id: number;
  name: string;
  description: string;
  icon: string;
  color: string;
}

interface Venue {
  id: number;
  name: string;
  address: string;
  city: string;
  capacity: number;
  email?: string;
}

@Component({
  selector: 'app-event-management',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatTabsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatDialogModule,
    MatSnackBarModule,
    MatCardModule,
    MatChipsModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './event-management.component.html',
  styleUrls: ['./event-management.component.scss']
})
export class EventManagementComponent implements OnInit {
  eventForm!: FormGroup;
  categoryForm!: FormGroup;
  venueForm!: FormGroup;

  events: Event[] = [];
  categories: Category[] = [];
  venues: Venue[] = [];

  displayedColumns: string[] = ['title', 'category', 'venue', 'startDate', 'status', 'actions'];
  categoryColumns: string[] = ['name', 'description', 'actions'];
  venueColumns: string[] = ['name', 'city', 'capacity', 'actions'];

  isLoading = false;
  activeTab = 0;
  editingEvent: Event | null = null;
  editingCategory: Category | null = null;
  editingVenue: Venue | null = null;

  constructor(
    private fb: FormBuilder,
    private eventService: EventService
  ) {}

  ngOnInit(): void {
    this.initializeForms();
    this.loadEvents();
    this.loadCategories();
    this.loadVenues();
  }

  // ============================================================================
  // FORMS INITIALIZATION
  // ============================================================================

  initializeForms(): void {
    // Event Form
    this.eventForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(5)]],
      description: ['', [Validators.required, Validators.minLength(20)]],
      categoryId: ['', Validators.required],
      venueId: ['', Validators.required],
      startDate: ['', Validators.required],
      endDate: ['', Validators.required],
      capacity: ['', [Validators.required, Validators.min(1)]],
      imageUrl: [''],
      ticketTiers: this.fb.array([])
    });

    // Category Form
    this.categoryForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      description: ['', Validators.required],
      icon: ['music'],
      color: ['#FF6B6B']
    });

    // Venue Form
    this.venueForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      address: ['', Validators.required],
      city: ['', Validators.required],
      postalCode: [''],
      capacity: ['', [Validators.required, Validators.min(1)]],
      phone: [''],
      email: ['', Validators.email]
    });

    // Add first empty ticket tier
    this.addTicketTier();
  }

  // ============================================================================
  // TICKET TIERS FORMARRAY MANAGEMENT
  // ============================================================================

  get ticketTiers(): FormArray {
    return this.eventForm.get('ticketTiers') as FormArray;
  }

  addTicketTier(): void {
    const tierForm = this.fb.group({
      name: ['', Validators.required],
      description: [''],
      price: ['', [Validators.required, Validators.min(0)]],
      quantity: ['', [Validators.required, Validators.min(1)]]
    });
    this.ticketTiers.push(tierForm);
  }

  removeTicketTier(index: number): void {
    if (this.ticketTiers.length > 1) {
      this.ticketTiers.removeAt(index);
    }
  }

  // ============================================================================
  // EVENTS CRUD
  // ============================================================================

  loadEvents(): void {
    this.isLoading = true;
    this.eventService.getOrganizerEvents().subscribe({
      next: (data) => {
        this.events = data;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading events', err);
        this.isLoading = false;
      }
    });
  }

  createEvent(): void {
    if (this.eventForm.invalid) {
      alert('Veuillez remplir tous les champs requis');
      return;
    }

    this.isLoading = true;
    const eventData: Event = {
      ...this.eventForm.value,
      status: 'DRAFT'
    };

    this.eventService.createEvent(eventData).subscribe({
      next: (createdEvent) => {
        this.events.push(createdEvent);
        this.eventForm.reset();
        this.ticketTiers.clear();
        this.addTicketTier();
        this.isLoading = false;
        alert('Événement créé avec succès!');
      },
      error: (err) => {
        console.error('Error creating event', err);
        alert('Erreur lors de la création de l\'événement');
        this.isLoading = false;
      }
    });
  }

  updateEvent(): void {
    if (!this.editingEvent || this.eventForm.invalid) {
      return;
    }

    this.isLoading = true;
    const eventData: Event = {
      ...this.eventForm.value,
      id: this.editingEvent.id
    };

    this.eventService.updateEvent(this.editingEvent.id!, eventData).subscribe({
      next: (updatedEvent) => {
        const index = this.events.findIndex(e => e.id === updatedEvent.id);
        if (index > -1) {
          this.events[index] = updatedEvent;
        }
        this.cancelEditEvent();
        this.isLoading = false;
        alert('Événement mis à jour avec succès!');
      },
      error: (err) => {
        console.error('Error updating event', err);
        alert('Erreur lors de la mise à jour');
        this.isLoading = false;
      }
    });
  }

  editEvent(event: Event): void {
    this.editingEvent = event;
    const tiers = event.ticketTiers || [];

    this.ticketTiers.clear();
    tiers.forEach(tier => {
      this.ticketTiers.push(this.fb.group({
        name: [tier.name, Validators.required],
        description: [tier.description || ''],
        price: [tier.price, [Validators.required, Validators.min(0)]],
        quantity: [tier.quantity, [Validators.required, Validators.min(1)]]
      }));
    });

    this.eventForm.patchValue({
      title: event.title,
      description: event.description,
      categoryId: event.categoryId,
      venueId: event.venueId,
      startDate: new Date(event.startDate),
      endDate: new Date(event.endDate),
      capacity: event.capacity,
      imageUrl: event.imageUrl
    });
  }

  cancelEditEvent(): void {
    this.editingEvent = null;
    this.eventForm.reset();
    this.ticketTiers.clear();
    this.addTicketTier();
  }

  deleteEvent(id: number): void {
    if (confirm('Êtes-vous sûr de vouloir supprimer cet événement?')) {
      this.eventService.deleteEvent(id).subscribe({
        next: () => {
          this.events = this.events.filter(e => e.id !== id);
          alert('Événement supprimé!');
        },
        error: (err) => console.error('Error deleting event', err)
      });
    }
  }

  publishEvent(id: number): void {
    this.eventService.publishEvent(id).subscribe({
      next: (event) => {
        const index = this.events.findIndex(e => e.id === id);
        if (index > -1) {
          this.events[index].status = 'PUBLISHED';
        }
        alert('Événement publié!');
      },
      error: (err) => console.error('Error publishing event', err)
    });
  }

  // ============================================================================
  // CATEGORIES CRUD
  // ============================================================================

  loadCategories(): void {
    this.eventService.getCategories().subscribe({
      next: (data) => {
        this.categories = data;
      },
      error: (err) => console.error('Error loading categories', err)
    });
  }

  createCategory(): void {
    if (this.categoryForm.invalid) {
      return;
    }

    this.eventService.createCategory(this.categoryForm.value).subscribe({
      next: (category) => {
        this.categories.push(category);
        this.categoryForm.reset();
        alert('Catégorie créée!');
      },
      error: (err) => console.error('Error creating category', err)
    });
  }

  updateCategory(): void {
    if (!this.editingCategory) {
      return;
    }

    this.eventService.updateCategory(this.editingCategory.id, this.categoryForm.value).subscribe({
      next: (category) => {
        const index = this.categories.findIndex(c => c.id === category.id);
        if (index > -1) {
          this.categories[index] = category;
        }
        this.cancelEditCategory();
        alert('Catégorie mise à jour!');
      },
      error: (err) => console.error('Error updating category', err)
    });
  }

  editCategory(category: Category): void {
    this.editingCategory = category;
    this.categoryForm.patchValue(category);
  }

  cancelEditCategory(): void {
    this.editingCategory = null;
    this.categoryForm.reset();
  }

  deleteCategory(id: number): void {
    if (confirm('Êtes-vous sûr?')) {
      this.eventService.deleteCategory(id).subscribe({
        next: () => {
          this.categories = this.categories.filter(c => c.id !== id);
          alert('Catégorie supprimée!');
        },
        error: (err) => console.error('Error deleting category', err)
      });
    }
  }

  // ============================================================================
  // VENUES CRUD
  // ============================================================================

  loadVenues(): void {
    this.eventService.getVenues().subscribe({
      next: (data) => {
        this.venues = data;
      },
      error: (err) => console.error('Error loading venues', err)
    });
  }

  createVenue(): void {
    if (this.venueForm.invalid) {
      return;
    }

    this.eventService.createVenue(this.venueForm.value).subscribe({
      next: (venue) => {
        this.venues.push(venue);
        this.venueForm.reset();
        alert('Lieu créé!');
      },
      error: (err) => console.error('Error creating venue', err)
    });
  }

  updateVenue(): void {
    if (!this.editingVenue) {
      return;
    }

    this.eventService.updateVenue(this.editingVenue.id, this.venueForm.value).subscribe({
      next: (venue) => {
        const index = this.venues.findIndex(v => v.id === venue.id);
        if (index > -1) {
          this.venues[index] = venue;
        }
        this.cancelEditVenue();
        alert('Lieu mis à jour!');
      },
      error: (err) => console.error('Error updating venue', err)
    });
  }

  editVenue(venue: Venue): void {
    this.editingVenue = venue;
    this.venueForm.patchValue(venue);
  }

  cancelEditVenue(): void {
    this.editingVenue = null;
    this.venueForm.reset();
  }

  deleteVenue(id: number): void {
    if (confirm('Êtes-vous sûr?')) {
      this.eventService.deleteVenue(id).subscribe({
        next: () => {
          this.venues = this.venues.filter(v => v.id !== id);
          alert('Lieu supprimé!');
        },
        error: (err) => console.error('Error deleting venue', err)
      });
    }
  }

  getCategoryName(id: number): string {
    return this.categories.find(c => c.id === id)?.name || 'N/A';
  }

  getVenueName(id: number): string {
    return this.venues.find(v => v.id === id)?.name || 'N/A';
  }
}
