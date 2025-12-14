import {
  Component,
  Input,
  Output,
  EventEmitter,
  ViewChild,
  AfterViewInit,
  OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  CdkDragDrop,
  moveItemInArray,
  transferArrayItem,
  DragDropModule,
  CdkDropList,
} from '@angular/cdk/drag-drop';
import { TaskItem } from '../task-item/task-item';
import { AddTask } from '../add-task/add-task';
import { EditTask } from '../edit-task/edit-task';
import { Column as ColumnModel, Task } from './column.model';
import { TaskService } from '../../services/task.service';
import { NotificationService } from '../../services/notification.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-column',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, TaskItem, AddTask, EditTask, DragDropModule],
  templateUrl: './column.html',
  styleUrls: ['./column.css'],
})
export class Column implements AfterViewInit, OnDestroy {
  @Input() column!: ColumnModel;
  @ViewChild('taskList') taskList?: CdkDropList;

  taskLists: string[] = [];

  isAddTaskVisible = false;
  isEditTaskVisible = false;
  isDeleteDialogVisible = false;
  isDeleteColumnDialogVisible = false;
  taskToDelete: Task | null = null;
  editingTask: Task | null = null;
  isEditingColumnName = false;
  editedColumnName = '';

  @Output() deleteColumn = new EventEmitter<ColumnModel>();

  private columnsSubscription?: Subscription;

  constructor(public taskService: TaskService, private notification: NotificationService) {}

  ngAfterViewInit() {
    this.updateTaskLists();

    this.columnsSubscription = this.taskService.columns$.subscribe(() => {
      this.updateTaskLists();
    });
  }

  ngOnDestroy() {
    if (this.columnsSubscription) {
      this.columnsSubscription.unsubscribe();
    }
  }

  private updateTaskLists() {
    setTimeout(() => {
      const allColumns = this.taskService.getColumns();
      this.taskLists = allColumns
        .filter((col) => col.name !== this.column.name)
        .map((col) => this.generateColumnId(col.name));
    });
  }

  get columnId(): string {
    return this.generateColumnId(this.column?.name || '');
  }

  private generateColumnId(columnName: string): string {
    return 'taskList-' + columnName.replace(/\s+/g, '-');
  }

  addtasktocolumn() {
    this.isAddTaskVisible = true;
    document.body.classList.add('modal-open');
  }

  closeAddTask() {
    this.isAddTaskVisible = false;
    document.body.classList.remove('modal-open');
  }

  onEditTask(task: Task) {
    this.editingTask = task;
    this.isEditTaskVisible = true;
    document.body.classList.add('modal-open');
  }

  onDeleteTask(task: any) {
    this.taskToDelete = task;
    this.isDeleteDialogVisible = true;
    document.body.classList.add('modal-open');
  }

  confirmDelete() {
    if (this.taskToDelete) {
      const taskIndex = this.column.tasks.indexOf(this.taskToDelete);
      if (taskIndex > -1) {
        this.taskService.deleteTask(this.column.name, taskIndex);
        this.notification.show(`Task "${this.taskToDelete.title}" deleted successfully!`, 'error');
      }
    }
    this.cancelDelete();
  }

  cancelDelete() {
    this.isDeleteDialogVisible = false;
    this.taskToDelete = null;
    document.body.classList.remove('modal-open');
  }

  closeEditTask() {
    this.isEditTaskVisible = false;
    this.editingTask = null;
    document.body.classList.remove('modal-open');
  }

  onTaskAdded(task: any) {
    task.status = this.column.name;
    this.taskService.addTask(task);
    this.closeAddTask();
  }

  onTaskUpdated(updatedTask: any) {
    if (this.editingTask) {
      const taskIndex = this.column.tasks.findIndex(
        (t) => t.title === this.editingTask?.title && t.status === this.editingTask?.status
      );

      if (taskIndex > -1) {
        if (updatedTask.status !== this.column.name) {
          this.taskService.deleteTask(this.column.name, taskIndex);
          this.taskService.addTask(updatedTask);
        } else {
          this.taskService.updateTask(this.column.name, taskIndex, updatedTask);
        }
        this.closeEditTask();
      }
    }
  }

  showDeleteColumnDialog() {
    this.isDeleteColumnDialogVisible = true;
    document.body.classList.add('modal-open');
  }

  cancelDeleteColumn() {
    this.isDeleteColumnDialogVisible = false;
    document.body.classList.remove('modal-open');
  }

  confirmColumnDeletion() {
    try {
      this.deleteColumn.emit(this.column);
      this.isDeleteColumnDialogVisible = false;
      document.body.classList.remove('modal-open');
    } catch (error) {
      console.error('Error during column deletion:', error);
    }
  }

  onDrop(event: CdkDragDrop<Task[]>) {
    document.dispatchEvent(new CustomEvent('cdkDragEnded'));

    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);

      const movedTask = event.container.data[event.currentIndex];
      this.notification.show(
        `Task "${movedTask.title}" rearranged within "${this.column.name}" column.`,
        'info'
      );
    } else {
      const prevColumnName = this.taskService
        .getColumns()
        .find((col) => col.tasks === event.previousContainer.data)?.name;
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );

      const movedTask = event.container.data[event.currentIndex];
      movedTask.status = this.column.name;
      this.notification.show(
        `Task "${movedTask.title}" moved from "${prevColumnName}" → "${this.column.name}"`,
        'info'
      );
    }

    this.taskService.setColumns(this.taskService.getColumns());
  }

  onTaskDragStarted() {
    document.dispatchEvent(new CustomEvent('cdkDragStarted'));
  }

  startEditingColumnName() {
    this.isEditingColumnName = true;
    this.editedColumnName = this.column.name;
  }

  saveColumnName() {
    if (this.editedColumnName.trim() && this.editedColumnName !== this.column.name) {
      const existingColumns = this.taskService.getColumns();
      const nameExists = existingColumns.some(
        (col) =>
          col.name.toLowerCase() === this.editedColumnName.trim().toLowerCase() &&
          col !== this.column
      );

      if (nameExists) {
        this.notification.show('A column with this name already exists!', 'error');
        return;
      }

      this.taskService.updateColumnName(this.column.name, this.editedColumnName.trim());
      this.notification.show(`Column renamed to "${this.editedColumnName.trim()}"`, 'success');
    }
    this.cancelEditingColumnName();
  }

  cancelEditingColumnName() {
    this.isEditingColumnName = false;
    this.editedColumnName = '';
  }

  onColumnNameKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.saveColumnName();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEditingColumnName();
    }
  }

  onColumnNamePaste(event: ClipboardEvent) {
    event.preventDefault();
    const pastedText = event.clipboardData?.getData('text') || '';
    const cleanText = pastedText.replace(/[\r\n]+/g, ' ').trim();
    this.editedColumnName = cleanText.substring(0, 20);
  }

  getColumnNameCharCountClass(): string {
    const length = this.editedColumnName.length;
    if (length >= 16) return 'warning';
    if (length >= 18) return 'danger';
    return 'normal';
  }
}
