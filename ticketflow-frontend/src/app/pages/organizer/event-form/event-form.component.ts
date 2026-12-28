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

    const duplicateId = this.route.snapshot.queryParamMap.get('duplicate');
    if (this.isEditMode && this.eventId) {
      this.loadEvent(this.eventId, false);
    } else if (duplicateId && Number(duplicateId) > 0) {
      this.loadEvent(Number(duplicateId), true);
    } else {
      this.addTicketTier();
    }
  }

  get ticketTiers(): FormArray {
    return this.eventForm.get('ticketTiers') as FormArray;
  }

  get selectedVenue(): any | undefined {
    const id = Number(this.eventForm.get('venueId')?.value);
    return id ? this.venues.find(v => v.id === id) : undefined;
  }

  get eventCapacity(): number {
    const value = parseInt(this.eventForm.get('capacity')?.value || '0', 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  get remainingCapacity(): number {
    return this.eventCapacity - this.getTotalTicketCapacity();
  }

  get capacityUsagePercent(): number {
    if (!this.eventCapacity) return 0;
    return Math.min(100, Math.round((this.getTotalTicketCapacity() / this.eventCapacity) * 100));
  }

  get venueCapacityError(): string | null {
    const venue = this.selectedVenue;
    if (venue && this.eventCapacity > venue.capacity) {
      return `La capacité dépasse celle du lieu (${venue.capacity} places max).`;
    }
    return null;
  }

  get eventDatesError(): string | null {
    const startVal = this.eventForm.get('startDateTime')?.value;
    const endVal = this.eventForm.get('endDateTime')?.value;
    if (!startVal || !endVal) return null;
    return new Date(startVal) < new Date(endVal)
      ? null
      : 'La date de fin doit être postérieure à la date de début.';
  }

  getTierSalesError(index: number): string | null {
    const tier = this.ticketTiers.at(index);
    const salesStart = tier?.get('salesStartDate')?.value;
    const salesEnd = tier?.get('salesEndDate')?.value;
    if (!salesStart || !salesEnd) return null;
    const start = new Date(salesStart);
    const end = new Date(salesEnd);
    if (!(start < end)) {
      return 'La fin des ventes doit suivre le début des ventes.';
    }
    const eventStartVal = this.eventForm.get('startDateTime')?.value;
    if (eventStartVal && end > new Date(eventStartVal)) {
      return 'La fin des ventes doit précéder le début de l’événement.';
    }
    return null;
  }

  get hasAnyTierSalesError(): boolean {
    for (let i = 0; i < this.ticketTiers.length; i++) {
      if (this.getTierSalesError(i)) return true;
    }
    return false;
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
      const quantity = parseInt(this.ticketTiers.at(i).get('quantity')?.value || '0', 10);
      if (Number.isFinite(quantity) && quantity > 0) {
        total += quantity;
      }
    }
    return total;
  }

  validateCapacity(): boolean {
    if (!this.eventCapacity) return true;
    return this.getTotalTicketCapacity() <= this.eventCapacity;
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

  loadEvent(id: number, asDuplicate = false) {
    this.loading = true;
    this.eventService.getManagedEvent(id).subscribe({
      next: (event) => {
        this.eventForm.patchValue({
          title: asDuplicate ? `Copie de ${event.title}`.slice(0, 150) : event.title,
          description: event.description,
          startDateTime: this.toDatetimeLocal(event.startDateTime),
          endDateTime: this.toDatetimeLocal(event.endDateTime),
          venueId: event.venue.id,
          categoryId: event.category.id,
          capacity: event.capacity,
          imageUrl: event.imageUrl
        });

        this.ticketTiers.clear();
        if (event.ticketTiers && event.ticketTiers.length > 0) {
          event.ticketTiers.forEach((tier: any) => {
            this.ticketTiers.push(this.createTicketTierForm(asDuplicate ? { ...tier, id: null } : tier));
          });
        } else {
          this.addTicketTier();
        }

        this.loading = false;
      },
      error: () => {
        this.error = 'Erreur lors du chargement de l’événement.';
        this.loading = false;
      }
    });
  }

  onSubmit() {
    if (this.loading || this.eventForm.invalid || !this.ticketTiers.length) {
      this.eventForm.markAllAsTouched();
      this.error = 'Veuillez corriger les champs signalés en rouge.';
      return;
    }

    if (this.eventDatesError || this.venueCapacityError || this.hasAnyTierSalesError) {
      this.eventForm.markAllAsTouched();
      this.error = this.eventDatesError || this.venueCapacityError || 'Vérifiez les périodes de vente des tarifs.';
      return;
    }

    if (!this.validateCapacity()) {
      this.error = 'Le nombre total de billets dépasse la capacité de l’événement.';
      return;
    }

    const formValue = this.eventForm.value;
    const starts = new Date(formValue.startDateTime);
    const ends = new Date(formValue.endDateTime);
    const ticketTiers = formValue.ticketTiers.map((tier: any) => ({
      id: tier.id,
      details: {
        name: tier.name.trim(),
        description: tier.description,
        price: tier.price,
        quantity: tier.quantity,
        salesStartDate: new Date(tier.salesStartDate).toISOString(),
        salesEndDate: new Date(tier.salesEndDate).toISOString()
      }
    }));

    this.loading = true;
    this.error = null;
    const payload = {
      title: formValue.title.trim(),
      description: formValue.description.trim(),
      startDateTime: starts.toISOString(),
      endDateTime: ends.toISOString(),
      venueId: Number(formValue.venueId),
      categoryId: Number(formValue.categoryId),
      capacity: Number(formValue.capacity),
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
    return this.ticketTiers.at(index)?.get(fieldName) || null;
  }
}
