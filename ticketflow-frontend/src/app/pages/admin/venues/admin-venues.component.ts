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

  showForm = false;
  editingId: number | null = null;
  formData = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    city: ['', [Validators.required, Validators.minLength(2)]],
    address: ['', [Validators.required, Validators.minLength(5)]],
    capacity: ['', [Validators.required, Validators.min(1)]]
  });

  ngOnInit() {
    this.loadVenues();
  }

  loadVenues() {
    this.loading = true;
    this.eventService.getVenues().subscribe({
      next: (data) => {
        this.venues = data || [];
        this.loading = false;
      },
      error: () => {
        this.error = 'Erreur lors du chargement des lieux';
        this.loading = false;
      }
    });
  }

  openForm(venue?: any) {
    if (venue) {
      this.editingId = venue.id;
      this.formData.patchValue(venue);
    } else {
      this.editingId = null;
      this.formData.reset();
    }
    this.showForm = true;
  }

  closeForm() {
    this.showForm = false;
    this.editingId = null;
    this.formData.reset();
  }

  onSubmit() {
    if (!this.formData.valid) return;

    const payload = this.formData.value;
    // Note: API à implémenter en Sprint 10
    alert('Fonctionnalité de sauvegarde à implémenter au sprint suivant');
    this.closeForm();
    this.loadVenues();
  }

  deleteVenue(id: number) {
    if (confirm('Êtes-vous sûr de vouloir supprimer ce lieu?')) {
      // Note: API à implémenter en Sprint 10
      alert('Suppression: Fonctionnalité à implémenter au sprint suivant');
      this.loadVenues();
    }
  }
}
