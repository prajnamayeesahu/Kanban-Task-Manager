import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Task } from '../column/column.model';
import { Column } from '../column/column.model';
import { NotificationService } from '../../services/notification.service';
import { AvatarService } from '../../services/avatar.service';

@Component({
  selector: 'app-edit-task',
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
  templateUrl: './edit-task.html',
  styleUrls: ['./edit-task.css'],
})
export class EditTask implements OnInit, OnDestroy {
  @Input() task!: Task;
  @Input() columns: Column[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() taskUpdated = new EventEmitter<Task>();

  title = '';
  description = '';
  priority = 'Medium';
  dueDate = '';
  dueDateModel: Date | null = null;
  assignee = 'Unassigned';
  status = '';

  private readonly WORD_LIMIT = 50;
  Math = Math;

  constructor(private notification: NotificationService, public avatarService: AvatarService) {}

  ngOnInit() {
    document.body.classList.add('modal-open');
    if (this.task) {
      this.title = this.task.title;
      this.description = this.task.description || '';
      this.priority = this.task.priority || 'Medium';
      this.dueDate = this.task.dueDate || '';
      this.assignee = this.task.assignee || 'Unassigned';
      this.status = this.task.status || '';

      if (this.dueDate) {
        this.dueDateModel = this.parseDateFromString(this.dueDate);
      }
    }
  }

  ngOnDestroy() {
    document.body.classList.remove('modal-open');
  }

  isFormValid(): boolean {
    return this.title.trim().length > 0 && this.status.trim().length > 0;
  }

  onDateChange(date: Date | null) {
    if (date) {
      this.dueDateModel = date;
      this.dueDate = this.formatDateForStorage(date);
    }
  }

  getFormattedDate(): string {
    if (!this.dueDateModel) return '';
    return this.dueDateModel.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  getWordCount(): number {
    if (!this.description || this.description.trim() === '') return 0;
    return this.description
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 0).length;
  }

  getWordsLeft(): number {
    return this.WORD_LIMIT - this.getWordCount();
  }

  isDescriptionOverLimit(): boolean {
    return this.getWordCount() > this.WORD_LIMIT;
  }

  getWordCountClass(): string {
    const wordsLeft = this.getWordsLeft();
    if (wordsLeft < 0) return 'over-limit';
    if (wordsLeft <= 5) return 'near-limit';
    return 'normal';
  }

  onDescriptionChange(): void {}

  onClose() {
    this.close.emit();
  }

  onSubmit() {
    if (!this.title.trim()) {
      this.notification.show('Please enter a task title', 'warning');
      return;
    }

    if (!this.status.trim()) {
      this.notification.show('Please select a status/column', 'warning');
      return;
    }

    if (this.isDescriptionOverLimit()) {
      this.notification.show(
        `Description exceeds ${this.WORD_LIMIT} words limit. Please reduce it.`,
        'error'
      );
      return;
    }

    const updatedTask: Task = {
      ...this.task,
      title: this.title,
      description: this.description,
      priority: this.priority,
      dueDate: this.dueDate,
      assignee: this.assignee,
      status: this.status,
    };

    this.taskUpdated.emit(updatedTask);
    this.notification.show(`Task "${this.title}" updated successfully!`, 'success');
    this.onClose();
  }

  onTitleKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
    }
  }

  onTitlePaste(event: ClipboardEvent) {
    event.preventDefault();
    const pastedText = event.clipboardData?.getData('text') || '';
    const cleanText = pastedText.replace(/[\r\n]+/g, ' ').trim();
    this.title = cleanText.substring(0, 30);
  }

  getTitleCharCountClass(): string {
    const length = this.title.length;
    if (length >= 27) return 'danger';
    if (length >= 24) return 'warning';
    return 'normal';
  }

  private formatDateForStorage(date: Date): string {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  private parseDateFromString(dateString: string): Date {
    return new Date(dateString);
  }
}
