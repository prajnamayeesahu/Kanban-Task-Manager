import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AvatarService, Assignee } from '../../services/avatar.service';
import { NotificationService } from '../../services/notification.service';
import { TaskService } from '../../services/task.service';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-assignee-manager',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './assignee-manager.html',
  styleUrls: ['./assignee-manager.css'],
})
export class AssigneeManager {
  @Output() close = new EventEmitter<void>();

  showAddForm = false;
  showRemoveList = false;
  newAssigneeName = '';
  assignees: Assignee[] = [];

  constructor(
    public avatarService: AvatarService,
    private notification: NotificationService,
    private taskService: TaskService,
    private auth: AuthService
  ) {
    this.loadAssignees();
  }

  loadAssignees(): void {
    this.assignees = this.avatarService.getAllAssignees();
  }

  onClose(): void {
    this.close.emit();
  }

  showAddAssignee(): void {
    this.showAddForm = true;
    this.showRemoveList = false;
    this.newAssigneeName = '';
  }

  showRemoveAssignee(): void {
    this.showRemoveList = true;
    this.showAddForm = false;
    this.loadAssignees();
  }

  backToMenu(): void {
    this.showAddForm = false;
    this.showRemoveList = false;
    this.newAssigneeName = '';
  }

  async addAssignee(): Promise<void> {
    if (!this.newAssigneeName.trim()) {
      this.notification.show('Please enter a name', 'warning');
      return;
    }
    const user = await firstValueFrom(this.auth.currentUser$);
    const result = await this.avatarService.addAssignee(this.newAssigneeName, user?.id);

    if (result.success) {
      this.notification.show(result.message, 'success');
      this.newAssigneeName = '';
      this.backToMenu();
      this.loadAssignees();
    } else {
      this.notification.show(result.message, 'error');
    }
  }

  async removeAssignee(name: string): Promise<void> {
    const user = await firstValueFrom(this.auth.currentUser$);
    const result = await this.avatarService.removeAssignee(name, user?.id);

    if (result.success) {
      this.reassignTasksToUnassigned(name);
      this.notification.show(result.message, 'success');
      this.loadAssignees();
    } else {
      this.notification.show(result.message, 'error');
    }
  }

  private reassignTasksToUnassigned(assigneeName: string): void {
    const columns = this.taskService.getColumns();
    let updatedTaskCount = 0;

    const updatedColumns = columns.map((column) => ({
      ...column,
      tasks: column.tasks.map((task) => {
        if (task.assignee === assigneeName) {
          updatedTaskCount++;
          return { ...task, assignee: 'Unassigned' };
        }
        return task;
      }),
    }));

    if (updatedTaskCount > 0) {
      this.taskService.setColumns(updatedColumns);
      this.notification.show(
        `${updatedTaskCount} task${updatedTaskCount > 1 ? 's' : ''} reassigned to "Unassigned"`,
        'info'
      );
    }
  }

  isDefaultAssignee(name: string): boolean {
    return this.avatarService.isDefaultAssignee(name);
  }

  getCharCount(): number {
    return this.newAssigneeName.length;
  }

  isNameValid(): boolean {
    return this.newAssigneeName.trim().length > 0 && this.newAssigneeName.length <= 50;
  }
}
