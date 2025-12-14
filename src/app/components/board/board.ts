import { Component, OnInit, OnDestroy, ElementRef, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Column as ColumnComponent } from '../column/column';
import { Column, Task } from '../column/column.model';
import { TaskService } from '../../services/task.service';
import { Subscription } from 'rxjs';
import {
  CdkDragDrop,
  CdkDragStart,
  CdkDragEnd,
  CdkDragMove,
  moveItemInArray,
  DragDropModule,
} from '@angular/cdk/drag-drop';
import { NotificationService } from '../../services/notification.service';

interface SearchResult {
  type: 'column' | 'task' | 'date';
  columnName?: string;
  taskTitle?: string;
  date?: Date;
}

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [CommonModule, ColumnComponent, DragDropModule],
  templateUrl: './board.html',
  styleUrls: ['./board.css'],
})
export class Board implements OnInit, OnDestroy {
  @ViewChild('boardContainer', { static: true }) boardContainer!: ElementRef;

  private subscription: Subscription;
  columns: Column[] = [];
  filteredColumns: Column[] = [];
  private allColumns: Column[] = [];
  private isDragging = false;
  private isColumnDragging = false;
  private autoScrollInterval: any;
  private columnAutoScrollInterval: any;
  private isSearchActive = false;

  constructor(private taskService: TaskService, private notification: NotificationService) {
    this.subscription = this.taskService.columns$.subscribe((updatedColumns) => {
      this.allColumns = updatedColumns;
      if (!this.isSearchActive) {
        this.columns = updatedColumns;
        this.filteredColumns = updatedColumns;
      }
    });
  }

  ngOnInit() {
    if (!window.localStorage.getItem('kanban-board-columns')) {
      this.taskService.setColumns(this.initialData);
    } else {
      const currentColumns = this.taskService.getColumns();
      this.columns = currentColumns;
      this.filteredColumns = currentColumns;
      this.allColumns = currentColumns;
    }

    document.addEventListener('cdkDragStarted', () => this.startDragScrolling());
    document.addEventListener('cdkDragEnded', () => this.stopDragScrolling());

    window.addEventListener('kanban-search', this.handleSearch.bind(this) as EventListener);
    window.addEventListener('kanban-clear-search', this.handleClearSearch.bind(this));
  }

  ngOnDestroy() {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
    this.stopDragScrolling();
    this.stopColumnDragScrolling();
    document.removeEventListener('cdkDragStarted', () => this.startDragScrolling());
    document.removeEventListener('cdkDragEnded', () => this.stopDragScrolling());
    window.removeEventListener('kanban-search', this.handleSearch.bind(this) as EventListener);
    window.removeEventListener('kanban-clear-search', this.handleClearSearch.bind(this));
  }

  private handleSearch(event: Event) {
    const customEvent = event as CustomEvent<SearchResult>;
    const result = customEvent.detail;
    this.isSearchActive = true;

    if (result.type === 'date' && result.date) {
      this.searchByDate(result.date);
    } else if (result.columnName) {
      this.searchByText(result.columnName);
    }
  }

  private handleClearSearch() {
    this.isSearchActive = false;
    this.columns = [...this.allColumns];
    this.filteredColumns = [...this.allColumns];
    this.notification.show('Search cleared. Showing all columns.', 'info');
  }

  private searchByText(query: string) {
    const searchQuery = query.toLowerCase().trim();

    // Find columns that match by name
    const matchingColumns = this.allColumns.filter((col) =>
      col.name.toLowerCase().includes(searchQuery)
    );

    // Find columns with matching tasks
    const columnsWithMatchingTasks: Column[] = [];

    this.allColumns.forEach((column) => {
      const matchingTasks = column.tasks.filter((task) =>
        task.title.toLowerCase().includes(searchQuery)
      );

      if (matchingTasks.length > 0) {
        columnsWithMatchingTasks.push({
          ...column,
          tasks: matchingTasks,
        });
      }
    });

    // Combine results: columns that match by name OR have matching tasks
    const allMatchingColumns: Column[] = [];
    const addedColumnNames = new Set<string>();

    // First, add all columns that match by name (with all their tasks)
    matchingColumns.forEach((col) => {
      allMatchingColumns.push(col);
      addedColumnNames.add(col.name);
    });

    // Then, add columns with matching tasks (filtered tasks only) if not already added
    columnsWithMatchingTasks.forEach((col) => {
      if (!addedColumnNames.has(col.name)) {
        allMatchingColumns.push(col);
        addedColumnNames.add(col.name);
      }
    });

    // Update the view
    this.columns = allMatchingColumns;
    this.filteredColumns = allMatchingColumns;

    // Show appropriate notification
    if (allMatchingColumns.length > 0) {
      const columnCount = matchingColumns.length;
      const taskColumnsCount = columnsWithMatchingTasks.length;
      const totalTasks = columnsWithMatchingTasks.reduce((sum, col) => sum + col.tasks.length, 0);

      let message = '';
      if (columnCount > 0 && totalTasks > 0) {
        message = `Found ${columnCount} column(s) and ${totalTasks} task(s) in ${taskColumnsCount} column(s)`;
      } else if (columnCount > 0) {
        message = `Found ${columnCount} column(s) matching "${query}"`;
      } else if (totalTasks > 0) {
        message = `Found ${totalTasks} task(s) in ${taskColumnsCount} column(s)`;
      }

      this.notification.show(message, 'success');

      // Scroll to first result
      setTimeout(() => {
        if (matchingColumns.length > 0) {
          this.scrollToColumn(matchingColumns[0].name);
        } else if (columnsWithMatchingTasks.length > 0) {
          const firstTask = columnsWithMatchingTasks[0].tasks[0];
          this.scrollToTask(columnsWithMatchingTasks[0].name, firstTask.title);
        }
      }, 100);
    } else {
      this.notification.show('No matching columns or tasks found', 'error');
    }
  }

  private searchByDate(date: Date) {
    const searchDate = new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    const columnsWithMatchingTasks: Column[] = [];

    this.allColumns.forEach((column) => {
      const matchingTasks = column.tasks.filter((task) => {
        const taskDate = task.dueDate;
        return taskDate === searchDate;
      });

      if (matchingTasks.length > 0) {
        columnsWithMatchingTasks.push({
          ...column,
          tasks: matchingTasks,
        });
      }
    });

    this.columns = columnsWithMatchingTasks;
    this.filteredColumns = columnsWithMatchingTasks;

    if (columnsWithMatchingTasks.length > 0) {
      const totalTasks = columnsWithMatchingTasks.reduce((sum, col) => sum + col.tasks.length, 0);
      this.notification.show(`Found ${totalTasks} task(s) due on ${searchDate}`, 'success');

      setTimeout(() => {
        const firstTask = columnsWithMatchingTasks[0].tasks[0];
        this.scrollToTask(columnsWithMatchingTasks[0].name, firstTask.title);
      }, 100);
    } else {
      this.notification.show(`No tasks found for ${searchDate}`, 'error');
    }
  }

  private scrollToColumn(columnName: string) {
    setTimeout(() => {
      const columnElement = document.querySelector(`[data-column-name="${columnName}"]`);
      if (columnElement) {
        columnElement.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center',
        });
      }
    }, 300);
  }

  private scrollToTask(columnName: string, taskTitle: string) {
    setTimeout(() => {
      const columnElement = document.querySelector(
        `[data-column-name="${columnName}"]`
      ) as HTMLElement;
      if (columnElement) {
        columnElement.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center',
        });

        setTimeout(() => {
          const taskElement = columnElement.querySelector(`[data-task-title="${taskTitle}"]`);
          if (taskElement) {
            taskElement.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
              inline: 'nearest',
            });

            taskElement.classList.add('highlight-task');
            setTimeout(() => {
              taskElement.classList.remove('highlight-task');
            }, 2000);
          }
        }, 500);
      }
    }, 100);
  }

  onColumnDragStarted(event: CdkDragStart) {
    this.isColumnDragging = true;
    this.startColumnAutoScroll();
  }

  onColumnDragEnded(event: CdkDragEnd) {
    this.isColumnDragging = false;
    this.stopColumnDragScrolling();
  }

  onColumnDragMoved(event: CdkDragMove) {
    if (!this.isColumnDragging) return;

    const boardElement = this.boardContainer.nativeElement;
    const containerRect = boardElement.getBoundingClientRect();
    const pointerX = event.pointerPosition.x;

    const scrollThreshold = 150;
    const scrollSpeed = 25;

    if (pointerX - containerRect.left < scrollThreshold && boardElement.scrollLeft > 0) {
      boardElement.scrollLeft = Math.max(0, boardElement.scrollLeft - scrollSpeed);
    } else if (containerRect.right - pointerX < scrollThreshold) {
      const maxScroll = boardElement.scrollWidth - boardElement.clientWidth;
      boardElement.scrollLeft = Math.min(maxScroll, boardElement.scrollLeft + scrollSpeed);
    }
  }

  onColumnDrop(event: CdkDragDrop<Column[]>) {
    this.isColumnDragging = false;
    this.stopColumnDragScrolling();

    if (event.previousIndex !== event.currentIndex) {
      const movedColumn = this.columns[event.previousIndex]?.name || 'Unknown Column';
      const newPosition = event.currentIndex + 1;

      moveItemInArray(this.columns, event.previousIndex, event.currentIndex);
      this.taskService.setColumns([...this.columns]);

      this.notification.show(
        `Column "${movedColumn}" rearranged to position ${newPosition}.`,
        'info'
      );
    }
  }

  private startColumnAutoScroll() {
    this.stopColumnDragScrolling();

    this.columnAutoScrollInterval = setInterval(() => {
      if (this.isColumnDragging) {
        this.handleColumnAutoScroll();
      }
    }, 16);
  }

  private stopColumnDragScrolling() {
    if (this.columnAutoScrollInterval) {
      clearInterval(this.columnAutoScrollInterval);
      this.columnAutoScrollInterval = null;
    }
  }

  private handleColumnAutoScroll() {
    if (!this.isColumnDragging) return;

    const boardElement = this.boardContainer.nativeElement;
    const rect = boardElement.getBoundingClientRect();
    const scrollThreshold = 200;
    const maxScrollSpeed = 30;

    const mouseX = this.getMouseX();

    if (mouseX) {
      const leftDistance = mouseX - rect.left;
      const rightDistance = rect.right - mouseX;

      if (leftDistance < scrollThreshold && boardElement.scrollLeft > 0) {
        const speed = Math.max(5, maxScrollSpeed * (1 - leftDistance / scrollThreshold));
        boardElement.scrollLeft = Math.max(0, boardElement.scrollLeft - speed);
      } else if (rightDistance < scrollThreshold) {
        const speed = Math.max(5, maxScrollSpeed * (1 - rightDistance / scrollThreshold));
        const maxScroll = boardElement.scrollWidth - boardElement.clientWidth;
        boardElement.scrollLeft = Math.min(maxScroll, boardElement.scrollLeft + speed);
      }
    }
  }

  @HostListener('document:dragover', ['$event'])
  onDragOver(event: DragEvent) {
    if (!this.isDragging || this.isColumnDragging) return;

    const boardElement = this.boardContainer.nativeElement;
    const rect = boardElement.getBoundingClientRect();
    const scrollThreshold = 120;
    const scrollSpeed = 15;

    if (event.clientX < rect.left + scrollThreshold) {
      boardElement.scrollLeft -= scrollSpeed;
    } else if (event.clientX > rect.right - scrollThreshold) {
      boardElement.scrollLeft += scrollSpeed;
    }
  }

  private startDragScrolling() {
    if (this.isColumnDragging) return;

    this.isDragging = true;
    this.autoScrollInterval = setInterval(() => {
      this.handleAutoScroll();
    }, 30);
  }

  private stopDragScrolling() {
    this.isDragging = false;
    if (this.autoScrollInterval) {
      clearInterval(this.autoScrollInterval);
      this.autoScrollInterval = null;
    }
  }

  private handleAutoScroll() {
    if (!this.isDragging || this.isColumnDragging) return;

    const boardElement = this.boardContainer.nativeElement;
    const rect = boardElement.getBoundingClientRect();
    const scrollThreshold = 180;
    const scrollSpeed = 20;

    const mouseX = this.getMouseX();

    if (mouseX && mouseX < rect.left + scrollThreshold) {
      boardElement.scrollLeft = Math.max(0, boardElement.scrollLeft - scrollSpeed);
    } else if (mouseX && mouseX > rect.right - scrollThreshold) {
      const maxScroll = boardElement.scrollWidth - boardElement.clientWidth;
      boardElement.scrollLeft = Math.min(maxScroll, boardElement.scrollLeft + scrollSpeed);
    }
  }

  private mouseX: number = 0;

  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    this.mouseX = event.clientX;
  }

  // Add touch position tracking
  @HostListener('document:touchmove', ['$event'])
  onTouchMove(event: TouchEvent) {
    if (event.touches.length > 0) {
      this.mouseX = event.touches[0].clientX;
    }
  }

  private getMouseX(): number {
    return this.mouseX;
  }

  onDeleteColumn(columnToDelete: Column) {
    const currentColumns = this.taskService.getColumns();
    const updatedColumns = currentColumns.filter((column) => column.name !== columnToDelete.name);
    this.taskService.setColumns(updatedColumns);

    this.notification.show(
      `Column "${columnToDelete.name}" has been removed from the board!`,
      'error'
    );
  }

  onColumnDeleted(columnToDelete: Column) {
    try {
      const currentColumns = this.taskService.getColumns();
      const updatedColumns = currentColumns.filter((column) => column.name !== columnToDelete.name);

      this.taskService.setColumns(updatedColumns);

      this.notification.show(
        `Column "${columnToDelete.name}" has been removed from the board!`,
        'error'
      );
    } catch (error) {
      console.error('Error in board column deletion:', error);
    }
  }

  private initialData: Column[] = [];
}
