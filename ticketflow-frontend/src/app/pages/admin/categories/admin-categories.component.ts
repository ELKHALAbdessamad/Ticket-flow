import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { EventService } from '../../../services/event.service';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './admin-categories.component.html',
  styleUrls: ['./admin-categories.component.scss']
})
export class AdminCategoriesComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly fb = inject(FormBuilder);

  categories: any[] = [];
  loading = false;
  error: string | null = null;
  successMessage: string | null = null;

  showForm = false;
  editingId: number | null = null;
  submitting = false;
  formData = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(500)]]
  });

  ngOnInit() {
    this.loadCategories();
  }

  loadCategories() {
    this.loading = true;
    this.error = null;
    this.eventService.getCategories().subscribe({
      next: (data) => {
        this.categories = data || [];
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement des catégories';
        this.loading = false;
        console.error(err);
      }
    });
  }

  openForm(category?: any) {
    if (category) {
      this.editingId = category.id;
      this.formData.patchValue(category);
    } else {
      this.editingId = null;
      this.formData.reset();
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
      this.eventService.updateCategory(this.editingId, payload).subscribe({
        next: () => {
          this.successMessage = 'Catégorie mise à jour avec succès';
          this.submitting = false;
          this.closeForm();
          this.loadCategories();
        },
        error: (err) => {
          this.error = 'Erreur lors de la mise à jour';
          this.submitting = false;
          console.error(err);
        }
      });
    } else {
      this.eventService.createCategory(payload).subscribe({
        next: () => {
          this.successMessage = 'Catégorie créée avec succès';
          this.submitting = false;
          this.closeForm();
          this.loadCategories();
        },
        error: (err) => {
          this.error = 'Erreur lors de la création';
          this.submitting = false;
          console.error(err);
        }
      });
    }
  }

  deleteCategory(id: number, name: string) {
    if (confirm(`Êtes-vous sûr de vouloir supprimer "${name}"?`)) {
      this.eventService.deleteCategory(id).subscribe({
        next: () => {
          this.successMessage = 'Catégorie supprimée avec succès';
          this.loadCategories();
        },
        error: (err) => {
          this.error = 'Erreur lors de la suppression';
          console.error(err);
        }
      });
    }
  }
}
