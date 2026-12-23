import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-admin-venues',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './admin-venues.component.html',
  styleUrls: ['./admin-venues.component.scss']
})
export class AdminVenuesComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly fb = inject(FormBuilder);

  venues: any[] = [];
  loading = false;
  error: string | null = null;
  successMessage: string | null = null;

  showForm = false;
  editingId: number | null = null;
  submitting = false;
  formData = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    city: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    address: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(300)]],
    country: ['Maroc', [Validators.maxLength(100)]],
    capacity: ['', [Validators.required, Validators.min(1)]],
    description: ['', [Validators.maxLength(2000)]]
  });

  ngOnInit() {
    this.loadVenues();
  }

  loadVenues() {
    this.loading = true;
    this.error = null;
    this.eventService.getVenues().subscribe({
      next: (data) => {
        this.venues = data || [];
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement des lieux';
        this.loading = false;
        console.error(err);
      }
    });
  }

  openForm(venue?: any) {
    if (venue) {
      this.editingId = venue.id;
      this.formData.patchValue(venue);
    } else {
      this.editingId = null;
      this.formData.reset({ country: 'Maroc' });
    }
    this.showForm = true;
    this.error = null;
    this.successMessage = null;
  }

  closeForm() {
    this.showForm = false;
    this.editingId = null;
    this.formData.reset();
    this.error = null;
  }

  onSubmit() {
    if (!this.formData.valid) return;

    this.submitting = true;
    this.error = null;
    const payload = this.formData.value;

    if (this.editingId) {
      this.eventService.updateVenue(this.editingId, payload).subscribe({
        next: () => {
          this.successMessage = 'Lieu mis à jour avec succès';
          this.submitting = false;
          this.closeForm();
          this.loadVenues();
        },
        error: (err) => {
          this.error = 'Erreur lors de la mise à jour';
          this.submitting = false;
          console.error(err);
        }
      });
    } else {
      this.eventService.createVenue(payload).subscribe({
        next: () => {
          this.successMessage = 'Lieu créé avec succès';
          this.submitting = false;
          this.closeForm();
          this.loadVenues();
        },
        error: (err) => {
          this.error = 'Erreur lors de la création';
          this.submitting = false;
          console.error(err);
        }
      });
    }
  }

  deleteVenue(id: number, name: string) {
    if (confirm(`Êtes-vous sûr de vouloir supprimer "${name}"?`)) {
      this.eventService.deleteVenue(id).subscribe({
        next: () => {
          this.successMessage = 'Lieu supprimé avec succès';
          this.loadVenues();
        },
        error: (err) => {
          this.error = 'Erreur lors de la suppression';
          console.error(err);
        }
      });
    }
  }
}
