import { Injectable, PLATFORM_ID, Inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Column, Task } from '../components/column/column.model';
import { isPlatformBrowser } from '@angular/common';
import { NotificationService } from './notification.service';
import { ColumnService } from './column.service';
import { AuthService } from './auth.service';

const STORAGE_KEY = 'kanban-board-columns';

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  private columnsSubject = new BehaviorSubject<Column[]>([]);
  columns$ = this.columnsSubject.asObservable();
  private isBrowser: boolean;
  private currentUserId: string | null = null;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private notificationService: NotificationService,
    private columnService: ColumnService,
    private authService: AuthService
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    // Subscribe to auth state
    this.authService.currentUser$.subscribe((user) => {
      this.currentUserId = user?.id || null;

      // Clear local storage when user logs out
      if (!user && this.isBrowser) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    });

    // Subscribe to Firestore columns
    this.columnService.columns$.subscribe((columns) => {
      this.columnsSubject.next(columns);
      if (this.isBrowser && columns.length > 0) {
        this.saveToLocalStorage(columns);
      }
    });

    if (this.isBrowser) {
      this.loadFromLocalStorage();
    }
  }

  private loadFromLocalStorage() {
    if (!this.isBrowser) return;

    try {
      const savedColumns = window.localStorage.getItem(STORAGE_KEY);
      if (savedColumns) {
        const columns = JSON.parse(savedColumns);
        this.columnsSubject.next(columns);
      }
    } catch (error) {
      console.error('Error loading data from localStorage:', error);
    }
  }

  private saveToLocalStorage(columns: Column[]) {
    if (!this.isBrowser) return;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(columns));
    } catch (error) {
      console.error('Error saving data to localStorage:', error);
    }
  }

  async setColumns(columns: Column[]): Promise<void> {
    this.columnsSubject.next(columns);
    this.saveToLocalStorage(columns);

    // Save to Firestore if user is logged in
    if (this.currentUserId) {
      try {
        await this.columnService.saveColumns(this.currentUserId, columns);
      } catch (err) {
        console.error('Failed to save columns to Firestore:', err);
        this.notificationService.show('Failed to sync columns to cloud', 'error');
      }
    }
  }

  getColumns(): Column[] {
    return [...this.columnsSubject.value];
  }

  async addTask(task: Task): Promise<void> {
    const columns = this.getColumns();
    const targetColumnIndex = columns.findIndex((col) => col.name === task.status);

    if (targetColumnIndex !== -1) {
      const updatedColumns = [...columns];
      if (!updatedColumns[targetColumnIndex].tasks) {
        updatedColumns[targetColumnIndex].tasks = [];
      }
      updatedColumns[targetColumnIndex].tasks = [...updatedColumns[targetColumnIndex].tasks, task];

      await this.setColumns(updatedColumns);
    } else {
      console.error(`No column found with name: ${task.status}`);
    }
  }

  async deleteTask(columnName: string, taskIndex: number): Promise<void> {
    const columns = this.getColumns();
    const targetColumnIndex = columns.findIndex((col) => col.name === columnName);

    if (targetColumnIndex !== -1) {
      const updatedColumns = [...columns];
      updatedColumns[targetColumnIndex].tasks.splice(taskIndex, 1);

      await this.setColumns(updatedColumns);
    }
  }

  async updateTask(columnName: string, taskIndex: number, updatedTask: Task): Promise<void> {
    const columns = this.getColumns();
    const targetColumnIndex = columns.findIndex((col) => col.name === columnName);

    if (targetColumnIndex !== -1) {
      const updatedColumns = [...columns];
      updatedColumns[targetColumnIndex].tasks[taskIndex] = updatedTask;

      await this.setColumns(updatedColumns);
    }
  }

  async updateColumnName(oldName: string, newName: string): Promise<void> {
    if (!this.currentUserId) {
      console.error('No user logged in');
      return;
    }

    await this.columnService.updateColumnName(this.currentUserId, oldName, newName);
  }

  async initializeForUser(userId: string): Promise<void> {
    this.currentUserId = userId;
    await this.columnService.syncFromFirestore(userId);
  }
}
