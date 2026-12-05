import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventSearchParams, Category } from '../../models/event.model';
import { EventService } from '../../services/event.service';

@Component({
  selector: 'app-event-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './event-search.component.html',
  styleUrls: ['./event-search.component.scss']
})
export class EventSearchComponent implements OnInit {
  @Output() searchChange = new EventEmitter<EventSearchParams>();

  keyword = '';
  categoryId: number | undefined;
  city = '';
  dateFrom = '';
  dateTo = '';
  minPrice: number | undefined;
  maxPrice: number | undefined;

  categories: Category[] = [];
  cities: string[] = [];
  loadingCategories = false;

  constructor(private eventService: EventService) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loadingCategories = true;
    this.eventService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.loadingCategories = false;
      },
      error: (error) => {
        console.error('Erreur lors du chargement des catégories:', error);
        this.loadingCategories = false;
      }
    });
  }

  onSearch(): void {
    const params: EventSearchParams = {
      keyword: this.keyword || undefined,
      categoryId: this.categoryId,
      city: this.city || undefined,
      dateFrom: this.dateFrom || undefined,
      dateTo: this.dateTo || undefined,
      minPrice: this.minPrice,
      maxPrice: this.maxPrice,
      sort: 'startDateTime',
      direction: 'asc'
    };

    this.searchChange.emit(params);
  }

  onReset(): void {
    this.keyword = '';
    this.categoryId = undefined;
    this.city = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.minPrice = undefined;
    this.maxPrice = undefined;
    this.onSearch();
  }

  get activeFilters(): Array<{ key: string; label: string }> {
    const filters: Array<{ key: string; label: string }> = [];
    if (this.keyword) filters.push({ key: 'keyword', label: `« ${this.keyword} »` });
    if (this.city) filters.push({ key: 'city', label: this.city });
    if (this.categoryId) filters.push({ key: 'categoryId', label: this.categories.find(category => category.id === this.categoryId)?.name ?? 'Catégorie' });
    if (this.dateFrom) filters.push({ key: 'dateFrom', label: `Dès le ${this.dateFrom}` });
    if (this.dateTo) filters.push({ key: 'dateTo', label: `Jusqu’au ${this.dateTo}` });
    if (this.minPrice !== undefined) filters.push({ key: 'minPrice', label: `À partir de ${this.minPrice} €` });
    if (this.maxPrice !== undefined) filters.push({ key: 'maxPrice', label: `Jusqu’à ${this.maxPrice} €` });
    return filters;
  }

  clearFilter(key: string): void {
    if (key === 'keyword') this.keyword = '';
    if (key === 'city') this.city = '';
    if (key === 'categoryId') this.categoryId = undefined;
    if (key === 'dateFrom') this.dateFrom = '';
    if (key === 'dateTo') this.dateTo = '';
    if (key === 'minPrice') this.minPrice = undefined;
    if (key === 'maxPrice') this.maxPrice = undefined;
    this.onSearch();
  }
}
