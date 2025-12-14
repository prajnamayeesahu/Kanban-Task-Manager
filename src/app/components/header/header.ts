import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { AddTask } from '../add-task/add-task';
import { TaskService } from '../../services/task.service';
import { Column } from '../column/column.model';
import { AddColumn } from '../add-column/add-column';
import { SearchBar, SearchResult } from '../search-bar/search-bar';
import { AssigneeManager } from '../assignee-manager/assignee-manager';
import { Subscription, Observable } from 'rxjs';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { ThemeService } from '../../services/theme.service';
import { AuthService, User } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, AddTask, AddColumn, SearchBar, MatIconModule, AssigneeManager],
  templateUrl: './header.html',
  styleUrls: ['./header.css'],
})
export class Header implements OnInit, OnDestroy {
  private subscription: Subscription;
  private userSubscription!: Subscription;
  public columns: Column[] = [];
  isAddTaskVisible = false;
  isAddColumnVisible = false;
  isAssigneeManagerVisible = false;
  isDarkMode = false;

  // Add profile dropdown properties
  currentUser$: Observable<User | null>;
  currentUser: User | null = null;
  isProfileDropdownOpen = false;

  constructor(
    private taskService: TaskService,
    private themeService: ThemeService,
    private authService: AuthService,
    private notification: NotificationService
  ) {
    this.subscription = this.taskService.columns$.subscribe((updatedColumns) => {
      this.columns = updatedColumns;
    });

    this.themeService.isDarkMode$.subscribe((isDark) => {
      this.isDarkMode = isDark;
    });

    this.currentUser$ = this.authService.currentUser$;
  }

  ngOnInit(): void {
    // Subscribe to current user to get userId for theme toggling
    this.userSubscription = this.authService.currentUser$.subscribe((user) => {
      this.currentUser = user;
    });
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
    }
  }

  // Close dropdown when clicking outside
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const clickedInside = target.closest('.profile-dropdown-wrapper');
    if (!clickedInside) {
      this.isProfileDropdownOpen = false;
    }
  }

  toggleProfileDropdown(event: Event): void {
    event.stopPropagation();
    this.isProfileDropdownOpen = !this.isProfileDropdownOpen;
  }

  onLogout(): void {
    this.authService.logout().subscribe({
      next: () => {
        this.notification.show('Logged out successfully', 'info');
      },
      error: (error) => {
        console.error('Logout error:', error);
        this.notification.show('Logout failed', 'error');
      },
    });
  }

  getUserInitials(user: User): string {
    return (
      user.avatar ||
      user.name
        .split(' ')
        .map((word) => word[0])
        .join('')
        .toUpperCase()
        .substr(0, 2)
    );
  }

  toggleTheme(): void {
    // Pass userId to save theme preference to Firestore
    this.themeService.toggleTheme(this.currentUser?.id);
  }

  openAssigneeManager(): void {
    this.isAssigneeManagerVisible = true;
  }

  closeAssigneeManager(): void {
    this.isAssigneeManagerVisible = false;
  }

  onSearch(result: SearchResult): void {
    window.dispatchEvent(new CustomEvent('kanban-search', { detail: result }));
  }

  onClearSearch(): void {
    window.dispatchEvent(new CustomEvent('kanban-clear-search'));
  }

  addNewColumn(): void {
    this.isAddColumnVisible = true;
  }

  onColumnAdded(columnName: string): void {
    const isDuplicate = this.columns.some(
      (col) => col.name.toLowerCase() === columnName.toLowerCase()
    );

    if (!isDuplicate) {
      const colors = this.getRandomColorPair();
      const newColumn: Column = {
        name: columnName,
        color: colors.border,
        backColor: colors.background,
        tasks: [],
      };
      this.taskService.setColumns([...this.columns, newColumn]);
    }
    this.isAddColumnVisible = false;
  }

  private getRandomColorPair(): { border: string; background: string } {
    const borderColors = [
      '#93c5fd',
      '#6ee7b7',
      '#fcd34d',
      '#fca5a5',
      '#c4b5fd',
      '#67e8f9',
      '#bef264',
      '#fdba74',
      '#f9a8d4',
      '#a5b4fc',
    ];

    const backgroundColors = [
      '#f8fafc',
      '#f6fff9',
      '#fffae8',
      '#fff6f6',
      '#fbfaff',
      '#f6feff',
      '#fbfff0',
      '#fffaf3',
      '#fff6fa',
      '#f8f9ff',
    ];

    const randomIndex = Math.floor(Math.random() * borderColors.length);

    return {
      border: borderColors[randomIndex],
      background: backgroundColors[randomIndex],
    };
  }

  addtasktocolumn(): void {
    this.isAddTaskVisible = true;
  }

  closeAddTask(): void {
    this.isAddTaskVisible = false;
  }
}
