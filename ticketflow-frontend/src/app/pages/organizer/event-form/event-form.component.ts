import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './event-form.component.html',
  styleUrls: ['./event-form.component.scss']
})
export class EventFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  private readonly eventService = inject(EventService);

  eventForm!: FormGroup;
  isEditMode = false;
  eventId: number | null = null;
  loading = false;
  error: string | null = null;
  
  venues: any[] = [];
  categories: any[] = [];
  loadingVenues = false;
  loadingCategories = false;

  ngOnInit() {
    this.eventId = this.route.snapshot.params['id'] ? +this.route.snapshot.params['id'] : null;
    this.isEditMode = !!this.eventId;

    this.eventForm = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(150)]],
      description: ['', [Validators.required, Validators.maxLength(2000)]],
      startDateTime: ['', Validators.required],
      endDateTime: ['', Validators.required],
      venueId: ['', Validators.required],
      categoryId: ['', Validators.required],
      capacity: ['', [Validators.required, Validators.min(1)]],
      imageUrl: ['']
    });

    this.loadVenues();
    this.loadCategories();

    if (this.isEditMode && this.eventId) {
      this.loadEvent(this.eventId);
    }
  }

  loadVenues() {
    this.loadingVenues = true;
    this.eventService.getVenues().subscribe({
      next: (venues) => {
        this.venues = venues;
        this.loadingVenues = false;
      },
      error: () => {
        this.loadingVenues = false;
      }
    });
  }

  loadCategories() {
    this.loadingCategories = true;
    this.eventService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.loadingCategories = false;
      },
      error: () => {
        this.loadingCategories = false;
      }
    });
  }

  loadEvent(id: number) {
    this.loading = true;
    this.eventService.getEvent(id).subscribe({
      next: (event) => {
        this.eventForm.patchValue({
          title: event.title,
          description: event.description,
          startDateTime: this.toDatetimeLocal(event.startDateTime),
          endDateTime: this.toDatetimeLocal(event.endDateTime),
          venueId: event.venue.id,
          categoryId: event.category.id,
          capacity: event.capacity,
          imageUrl: event.imageUrl
        });
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement de l\'événement';
        this.loading = false;
      }
    });
  }

  onSubmit() {
    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.error = null;

    const formValue = this.eventForm.value;
    const payload = {
      ...formValue,
      startDateTime: new Date(formValue.startDateTime).toISOString(),
      endDateTime: new Date(formValue.endDateTime).toISOString()
    };

    const request = this.isEditMode && this.eventId
      ? this.eventService.updateEvent(this.eventId, payload)
      : this.eventService.createEvent(payload);

    request.subscribe({
      next: () => {
        this.router.navigate(['/organisateur/evenements']);
      },
      error: (err) => {
        this.error = err.error?.message || 'Erreur lors de l\'enregistrement';
        this.loading = false;
      }
    });
  }

  toDatetimeLocal(isoString: string): string {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }
}
