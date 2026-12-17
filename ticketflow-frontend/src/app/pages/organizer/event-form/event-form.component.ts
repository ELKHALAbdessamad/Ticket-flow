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
      imageUrl: [''],
      ticketTiers: this.fb.array([])
    });

    this.loadVenues();
    this.loadCategories();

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
      name: [tier?.name || '', [Validators.required, Validators.maxLength(50)]],
      description: [tier?.description || '', Validators.maxLength(500)],
      price: [tier?.price || '', [Validators.required, Validators.min(0)]],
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
    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      return;
    }

    // Validate capacity constraint
    if (!this.validateCapacity()) {
      this.error = `La capacité totale des catégories (${this.getTotalTicketCapacity()}) ne peut pas dépasser la capacité de l'événement (${this.eventForm.get('capacity')?.value})`;
      return;
    }

    // Validate at least one ticket tier
    if (this.ticketTiers.length === 0) {
      this.error = 'Au moins une catégorie de billet est requise';
      return;
    }

    this.loading = true;
    this.error = null;

    const formValue = this.eventForm.value;
    const payload = {
      title: formValue.title,
      description: formValue.description,
      startDateTime: new Date(formValue.startDateTime).toISOString(),
      endDateTime: new Date(formValue.endDateTime).toISOString(),
      venueId: formValue.venueId,
      categoryId: formValue.categoryId,
      capacity: formValue.capacity,
      imageUrl: formValue.imageUrl
    };

    // First create/update the event
    const eventRequest = this.isEditMode && this.eventId
      ? this.eventService.updateEvent(this.eventId, payload)
      : this.eventService.createEvent(payload);

    eventRequest.subscribe({
      next: (event) => {
        const eventIdToUse = this.eventId || event.id;
        
        // Handle ticket tiers
        this.saveTicketTiers(eventIdToUse, formValue.ticketTiers).then(() => {
          this.router.navigate(['/organisateur/evenements']);
        }).catch((err) => {
          this.error = 'Erreur lors de l\'enregistrement des catégories de billets';
          this.loading = false;
        });
      },
      error: (err) => {
        this.error = err.error?.message || 'Erreur lors de l\'enregistrement';
        this.loading = false;
      }
    });
  }

  private saveTicketTiers(eventId: number, tiers: any[]): Promise<void> {
    return new Promise(async (resolve, reject) => {
      try {
        const promises = [];
        
        for (const tier of tiers) {
          if (tier.name && tier.price !== null && tier.price !== '' && tier.quantity) {
            const tierPayload = {
              name: tier.name,
              description: tier.description || '',
              price: parseFloat(tier.price),
              quantity: parseInt(tier.quantity, 10),
              salesStartDate: new Date(tier.salesStartDate).toISOString(),
              salesEndDate: new Date(tier.salesEndDate).toISOString()
            };
            
            if (tier.id) {
              // Update existing tier
              promises.push(
                this.eventService.updateTicketTier(tier.id, tierPayload).toPromise()
              );
            } else {
              // Create new tier
              promises.push(
                this.eventService.createTicketTier(eventId, tierPayload).toPromise()
              );
            }
          }
        }
        
        // Wait for all tier operations to complete
        await Promise.all(promises);
        resolve();
      } catch (err) {
        reject(err);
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
