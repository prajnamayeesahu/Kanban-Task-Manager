import { Component, EventEmitter, Output, Input, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Column } from '../column/column.model';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-add-column',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './add-column.html',
  styleUrls: ['./add-column.css'],
})
export class AddColumn implements OnInit, OnDestroy {
  @Input() existingColumns: Column[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() columnAdded = new EventEmitter<string>();

  columnName = '';
  errorMessage = '';

  constructor(private notification: NotificationService) { }

  submitColumn() {
    const trimmedName = this.columnName.trim();
    if (!trimmedName) {
      return;
    }

    // Check for duplicates
    const isDuplicate = this.existingColumns.some(
      (col) => col.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (isDuplicate) {
      this.errorMessage = 'A column with this name already exists';
      return;
    }

    this.columnAdded.emit(trimmedName);
    this.notification.show(`Column "${this.columnName}" added successfully!`, 'success');

    this.columnName = '';
    this.errorMessage = '';
  }

  ngOnInit() {
    document.body.classList.add('modal-open');
  }

  ngOnDestroy() {
    document.body.classList.remove('modal-open');
  }

  // Clearing error message when user starts typing
  onInput() {
    if (this.errorMessage) {
      this.errorMessage = '';
    }
  }

  onColumnNameKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      return;
    }
  }

  onColumnNamePaste(event: ClipboardEvent) {
    event.preventDefault();
    const pastedText = event.clipboardData?.getData('text') || '';
    const cleanText = pastedText.replace(/[\r\n]+/g, ' ').trim();
    this.columnName = cleanText.substring(0, 20); 
  }

  getColumnNameCharCountClass(): string {
    const length = this.columnName.length;
    if (length >= 16) return 'warning';
    if (length >= 18) return 'danger';
    return 'normal';
  }

  onClose() {
    this.close.emit();
  }
}