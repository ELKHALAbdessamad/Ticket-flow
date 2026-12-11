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

  showForm = false;
  editingId: number | null = null;
  formData = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(500)]]
  });

  ngOnInit() {
    this.loadCategories();
  }

  loadCategories() {
    this.loading = true;
    this.eventService.getCategories().subscribe({
      next: (data) => {
        this.categories = data || [];
        this.loading = false;
      },
      error: () => {
        this.error = 'Erreur lors du chargement des catégories';
        this.loading = false;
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
    // For now, just show success message
    alert('Fonctionnalité de sauvegarde à implémenter au sprint suivant');
    this.closeForm();
    this.loadCategories();
  }

  deleteCategory(id: number) {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette catégorie?')) {
      // Note: API à implémenter en Sprint 10
      alert('Suppression: Fonctionnalité à implémenter au sprint suivant');
      this.loadCategories();
    }
  }
}
