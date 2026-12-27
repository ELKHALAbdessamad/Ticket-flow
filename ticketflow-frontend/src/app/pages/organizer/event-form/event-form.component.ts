import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormArray } from '@angular/forms';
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
  ticketTypeTemplates: any[] = [];
  loadingVenues = false;
  loadingCategories = false;
  loadingTemplates = false;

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
      imageUrl: [''],
      ticketTiers: this.fb.array([])
    });

    this.loadVenues();
    this.loadCategories();
    this.loadTicketTypeTemplates();

    if (this.isEditMode && this.eventId) {
      this.loadEvent(this.eventId);
    } else {
      // Add one empty tier by default for new events
      this.addTicketTier();
    }
  }

  get ticketTiers(): FormArray {
    return this.eventForm.get('ticketTiers') as FormArray;
  }

  createTicketTierForm(tier?: any): FormGroup {
    return this.fb.group({
      id: [tier?.id || null],
      name: [tier?.name ?? '', [Validators.required, Validators.maxLength(150)]],
      description: [tier?.description || '', Validators.maxLength(500)],
      price: [tier?.price ?? '', [Validators.required, Validators.min(0)]],
      quantity: [tier?.quantity || '', [Validators.required, Validators.min(1)]],
      salesStartDate: [tier ? this.toDatetimeLocal(tier.salesStartDate) : '', Validators.required],
      salesEndDate: [tier ? this.toDatetimeLocal(tier.salesEndDate) : '', Validators.required]
    });
  }

  addTicketTier() {
    this.ticketTiers.push(this.createTicketTierForm());
  }

  removeTicketTier(index: number) {
    this.ticketTiers.removeAt(index);
  }

  getTotalTicketCapacity(): number {
    let total = 0;
    for (let i = 0; i < this.ticketTiers.length; i++) {
      const quantity = this.ticketTiers.at(i).get('quantity')?.value;
      if (quantity) {
        total += parseInt(quantity, 10);
      }
    }
    return total;
  }

  validateCapacity(): boolean {
    const eventCapacity = parseInt(this.eventForm.get('capacity')?.value || '0', 10);
    const totalTierCapacity = this.getTotalTicketCapacity();
    return totalTierCapacity <= eventCapacity;
  }

  loadVenues() {
    this.loadingVenues = true;
    this.eventService.getVenues().subscribe({
      next: (venues) => {
        this.venues = venues;
        this.loadingVenues = false;
      },
      error: () => {
        this.error = 'Impossible de charger les lieux.';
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
        this.error = 'Impossible de charger les catégories événementielles.';
        this.loadingCategories = false;
      }
    });
  }

  loadTicketTypeTemplates() {
    this.loadingTemplates = true;
    this.eventService.getTicketTypeTemplates().subscribe({
      next: (templates) => {
        this.ticketTypeTemplates = templates;
        this.loadingTemplates = false;
      },
      error: () => {
        this.loadingTemplates = false;
      }
    });
  }

  loadEvent(id: number) {
    this.loading = true;
    this.eventService.getManagedEvent(id).subscribe({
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
        
        // Load existing ticket tiers
        this.ticketTiers.clear();
        if (event.ticketTiers && event.ticketTiers.length > 0) {
          event.ticketTiers.forEach((tier: any) => {
            this.ticketTiers.push(this.createTicketTierForm(tier));
          });
        } else {
          this.addTicketTier(); // Add at least one empty tier
        }
        
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement de l\'événement';
        this.loading = false;
      }
    });
  }

  onSubmit() {
    if (this.loading || this.eventForm.invalid || !this.ticketTiers.length) {
      this.eventForm.markAllAsTouched();
      return;
    }

    const formValue = this.eventForm.value;
    const starts = new Date(formValue.startDateTime);
    const ends = new Date(formValue.endDateTime);
    if (!(starts < ends)) {
      this.error = 'La date de fin doit suivre la date de début.';
      return;
    }
    if (!this.validateCapacity()) {
      this.error = 'Le nombre de billets dépasse la capacité de l’événement.';
      return;
    }
    const ticketTiers = [];
    for (const tier of formValue.ticketTiers) {
      const salesStart = new Date(tier.salesStartDate);
      const salesEnd = new Date(tier.salesEndDate);
      const name = tier.name.trim();
      if (!name || !(salesStart < salesEnd && salesEnd <= starts)) {
        this.error = 'Chaque type de billet doit avoir un nom et une période de vente valide avant le début de l’événement.';
        return;
      }
      ticketTiers.push({
        id: tier.id,
        details: {
          name, description: tier.description, price: tier.price, quantity: tier.quantity,
          salesStartDate: salesStart.toISOString(), salesEndDate: salesEnd.toISOString()
        }
      });
    }

    this.loading = true;
    this.error = null;
    const payload = {
      title: formValue.title.trim(),
      description: formValue.description.trim(),
      startDateTime: starts.toISOString(),
      endDateTime: ends.toISOString(),
      venueId: Number(formValue.venueId),
      categoryId: Number(formValue.categoryId),
      capacity: formValue.capacity,
      imageUrl: formValue.imageUrl,
      ticketTiers
    };
    const request = this.eventId === null
      ? this.eventService.createEvent(payload)
      : this.eventService.updateEvent(this.eventId, payload);
    request.subscribe({
      next: () => this.router.navigate(['/organizer/my-events']),
      error: (err) => {
        this.error = err.error?.detail || err.error?.message || 'Erreur lors de l’enregistrement.';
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

  getFormControl(index: number, fieldName: string): any {
    const control = this.ticketTiers.at(index)?.get(fieldName);
    return control || null;
  }
}
