import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatChipsModule } from '@angular/material/chips';
import { Task } from '../column/column.model';
import { AvatarService } from '../../services/avatar.service';

@Component({
  selector: 'app-task-item',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatChipsModule,
  ],
  templateUrl: './task-item.html',
  styleUrls: ['./task-item.css'],
})
export class TaskItem {
  @Input() task!: Task;
  @Output() editTask = new EventEmitter<Task>();
  @Output() deleteTask = new EventEmitter<Task>();

  constructor(public avatarService: AvatarService) {}

  onEditTask(task: Task) {
    this.editTask.emit(task);
  }

  onDeleteTask(task: Task) {
    this.deleteTask.emit(task);
  }

  getPriorityClass(priority: string): string {
    switch (priority?.toLowerCase()) {
      case 'high':
        return 'priority-high';
      case 'medium':
        return 'priority-medium';
      case 'low':
        return 'priority-low';
      default:
        return 'priority-medium';
    }
  }

  getPriorityText(priority: string): string {
    return `${priority} priority`;
  }

  getAvatarUrl(): string {
    if (!this.task.assignee || this.task.assignee === 'Unassigned') {
      return '';
    }
    return this.avatarService.getAvatar(this.task.assignee);
  }

  getInitials(): string {
    if (!this.task.assignee || this.task.assignee === 'Unassigned') {
      return '?';
    }
    return this.avatarService.getInitials(this.task.assignee);
  }

  getAvatarColor(): string {
    if (!this.task.assignee || this.task.assignee === 'Unassigned') {
      return '#6b7280';
    }
    return this.avatarService.getColor(this.task.assignee);
  }

  hasAssignee(): boolean {
    return !!(this.task.assignee && this.task.assignee !== 'Unassigned');
  }
}
