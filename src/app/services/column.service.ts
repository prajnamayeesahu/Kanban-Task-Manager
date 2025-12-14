import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
  Firestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  Unsubscribe,
  updateDoc,
} from '@angular/fire/firestore';
import { AuthService } from './auth.service';
import { Column, Task } from '../components/column/column.model';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ColumnService {
  private columnsSubject = new BehaviorSubject<Column[]>([]);
  public columns$ = this.columnsSubject.asObservable();
  private unsubscribe: Unsubscribe | null = null;
  private isSyncing = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private firestore: Firestore,
    private authService: AuthService
  ) {
    this.authService.currentUser$.subscribe((user) => {
      if (user) {
        this.syncFromFirestore(user.id);
      } else {
        this.detachListener();
        this.columnsSubject.next([]);
      }
    });
  }

 
  initializeListener(userId: string): void {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping listener setup');
      return;
    }

    if (this.unsubscribe) {
      this.unsubscribe();
    }

    const colRef = collection(this.firestore, `users/${userId}/columns`);
    const q = query(colRef, orderBy('order'));

    this.unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (this.isSyncing) {
          return;
        }

        const columns: Column[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          columns.push({
            name: data['name'],
            color: data['color'],
            backColor: data['backColor'],
            tasks: data['tasks'] || [],
            order: data['order'] || 0,
          });
        });
        this.columnsSubject.next(columns);
      },
      (error) => {
        console.error('Error listening to columns:', error);
      }
    );
  }


  detachListener(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.columnsSubject.next([]);
  }


  async syncFromFirestore(userId: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping syncFromFirestore');
      return;
    }

    try {
      const colRef = collection(this.firestore, `users/${userId}/columns`);
      const q = query(colRef, orderBy('order'));
      const snapshot = await getDocs(q);

      const columns: Column[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        columns.push({
          name: data['name'],
          color: data['color'],
          backColor: data['backColor'],
          tasks: data['tasks'] || [],
          order: data['order'] || 0,
        });
      });

      this.columnsSubject.next(columns);

      this.initializeListener(userId);
    } catch (err) {
      console.error('Error syncing columns from Firestore:', err);
    }
  }

 
  async saveColumns(userId: string, columns: Column[]): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping saveColumns');
      return;
    }

    try {
      this.isSyncing = true;
      this.columnsSubject.next(columns);

      const colPath = `users/${userId}/columns`;

      const existingSnap = await getDocs(collection(this.firestore, colPath));
      const existingIds = new Set<string>();
      existingSnap.forEach((d) => existingIds.add(d.id));

      const keepIds = new Set<string>();

      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        const id = this.sanitizeColumnId(col.name);
        keepIds.add(id);

        const docRef = doc(this.firestore, colPath, id);
        await setDoc(docRef, {
          name: col.name,
          color: col.color,
          backColor: col.backColor,
          tasks: col.tasks || [],
          order: i,
          updatedAt: new Date(),
        });
      }

      for (const existingId of existingIds) {
        if (!keepIds.has(existingId)) {
          const toDelete = doc(this.firestore, colPath, existingId);
          await deleteDoc(toDelete);
        }
      }

      setTimeout(() => {
        this.isSyncing = false;
      }, 500);
    } catch (err) {
      console.error('Error saving columns to Firestore:', err);
      this.isSyncing = false;
      throw err;
    }
  }

  async updateColumnName(userId: string, oldName: string, newName: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping updateColumnName');
      return;
    }

    try {
      this.isSyncing = true;
      const columns = this.columnsSubject.value.map((col) => {
        if (col.name === oldName) {
          return {
            ...col,
            name: newName,
            tasks: col.tasks.map((task) => ({ ...task, status: newName })),
          };
        }
        return col;
      });
      this.columnsSubject.next(columns);

      const oldId = this.sanitizeColumnId(oldName);
      const newId = this.sanitizeColumnId(newName);
      const colPath = `users/${userId}/columns`;

      const oldDocRef = doc(this.firestore, colPath, oldId);
      const columnToUpdate = columns.find((col) => col.name === newName);

      if (columnToUpdate) {
        if (oldId !== newId) {
          const newDocRef = doc(this.firestore, colPath, newId);
          await setDoc(newDocRef, {
            name: columnToUpdate.name,
            color: columnToUpdate.color,
            backColor: columnToUpdate.backColor,
            tasks: columnToUpdate.tasks || [],
            order: columnToUpdate.order || 0,
            updatedAt: new Date(),
          });
          await deleteDoc(oldDocRef);
        } else {
          await updateDoc(oldDocRef, {
            name: newName,
            tasks: columnToUpdate.tasks || [],
            updatedAt: new Date(),
          });
        }
      }
      setTimeout(() => {
        this.isSyncing = false;
      }, 500);
    } catch (err) {
      console.error('Error updating column name in Firestore:', err);
      this.isSyncing = false;
      throw err;
    }
  }


  async addColumn(userId: string, column: Column): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping addColumn');
      return;
    }

    try {
      const columns = [...this.columnsSubject.value, column];
      await this.saveColumns(userId, columns);
    } catch (err) {
      console.error('Error adding column to Firestore:', err);
      throw err;
    }
  }


  async deleteColumn(userId: string, columnName: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping deleteColumn');
      return;
    }

    try {
      const columns = this.columnsSubject.value.filter((col) => col.name !== columnName);
      await this.saveColumns(userId, columns);
    } catch (err) {
      console.error('Error deleting column from Firestore:', err);
      throw err;
    }
  }

  async updateColumn(userId: string, oldName: string, updatedColumn: Column): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping updateColumn');
      return;
    }

    try {
      const columns = this.columnsSubject.value.map((col) =>
        col.name === oldName ? updatedColumn : col
      );
      await this.saveColumns(userId, columns);
    } catch (err) {
      console.error('Error updating column in Firestore:', err);
      throw err;
    }
  }

  async initializeEmptyBoard(userId: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping initializeEmptyBoard');
      return;
    }

    const colPath = `users/${userId}/columns`;
    const snap = await getDocs(collection(this.firestore, colPath));

    if (!snap.empty) {
      await this.syncFromFirestore(userId);
      return;
    }

    this.columnsSubject.next([]);
  }

 
  private sanitizeColumnId(columnName: string): string {
    return encodeURIComponent(columnName.replace(/[\/\\#?]/g, '_'));
  }

 
  getColumns(): Column[] {
    return [...this.columnsSubject.value];
  }
}
