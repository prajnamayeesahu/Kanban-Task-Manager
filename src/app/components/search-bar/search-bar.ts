import { Component, Output, EventEmitter, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';

export interface SearchResult {
  type: 'column' | 'task' | 'date';
  columnName?: string;
  taskTitle?: string;
  date?: Date;
}

@Component({
  selector: 'app-search-bar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatInputModule,
    MatFormFieldModule,
  ],
  templateUrl: './search-bar.html',
  styleUrls: ['./search-bar.css'],
})
export class SearchBar {
  @Output() search = new EventEmitter<SearchResult>();
  @Output() clear = new EventEmitter<void>();
  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;

  searchQuery: string = '';
  selectedDate: Date | null = null;

  onSearch() {
    if (this.selectedDate) {
      return;
    }
    if (!this.searchQuery.trim()) return;

    this.search.emit({
      type: 'column',
      columnName: this.searchQuery.trim(),
    });
  }

  onClear() {
    this.searchQuery = '';
    this.selectedDate = null;
    this.clear.emit();
    setTimeout(() => {
      this.searchInput?.nativeElement.focus();
    }, 0);
  }

  onDateSelected(date: Date | null) {
    if (date) {
      this.selectedDate = date;
      this.searchQuery = '';
      this.search.emit({
        type: 'date',
        date: date,
      });
    }
  }

  onKeyPress(event: KeyboardEvent) {
    if (event.key === 'Enter' && !this.selectedDate) {
      this.onSearch();
    }
  }

  removeDateFilter() {
    this.selectedDate = null;
    this.clear.emit();
    setTimeout(() => {
      this.searchInput?.nativeElement.focus();
    }, 0);
  }
}
