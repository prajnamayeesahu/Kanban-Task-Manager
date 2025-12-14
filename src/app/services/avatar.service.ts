import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Firestore, collection, getDocs, doc, setDoc, deleteDoc } from '@angular/fire/firestore';

export interface Assignee {
  name: string;
  avatar: string;
  initials: string;
  color: string;
  locked?: boolean; 
}

@Injectable({ providedIn: 'root' })
export class AvatarService {
  private readonly STORAGE_KEY = 'kanban-assignees';
  private assigneesSubject = new BehaviorSubject<Assignee[]>([]);
  public assignees$ = this.assigneesSubject.asObservable();

  private defaultAssignees: Assignee[] = [];

  constructor(private firestore?: Firestore) {
    this.loadAssignees();
  }

  private loadAssignees(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const assignees = JSON.parse(stored) as Assignee[];
        this.assigneesSubject.next(assignees);
        return;
      }
    } catch (err) {
      console.error('Error reading assignees from localStorage', err);
    }
    this.resetToDefaults();
  }

  private saveAssigneesLocal(assignees: Assignee[]): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(assignees));
    } catch (err) {
      console.error('Error saving assignees to localStorage', err);
    }
    this.assigneesSubject.next(assignees);
  }

  resetToDefaults(): void {
    this.saveAssigneesLocal([...this.defaultAssignees]);
  }

  getAllAssignees(): Assignee[] {
    return this.assigneesSubject.value;
  }

  getAssignee(name: string): Assignee | undefined {
    return this.getAllAssignees().find((a) => a.name === name);
  }

  getAvatar(name: string): string {
    const assignee = this.getAssignee(name);
    return assignee?.avatar || '';
  }

  getInitials(name: string): string {
    const assignee = this.getAssignee(name);
    if (assignee) return assignee.initials;

    return name
      .split(' ')
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  }

  getColor(name: string): string {
    const assignee = this.getAssignee(name);
    return assignee?.color || '#6b7280';
  }


  async addAssignee(name: string, userId?: string): Promise<{ success: boolean; message: string }> {
    const trimmedName = name.trim();
    if (!trimmedName) return { success: false, message: 'Name cannot be empty' };

    const assignees = this.getAllAssignees();
    const exists = assignees.some((a) => a.name.toLowerCase() === trimmedName.toLowerCase());
    if (exists) return { success: false, message: 'Assignee already exists' };

    const newAssignee: Assignee = {
      name: trimmedName,
      avatar: this.generateAvatar(trimmedName),
      initials: this.generateInitials(trimmedName),
      color: this.getRandomColor(),
      locked: false, 
    };

    const updated = [...assignees, newAssignee];

  
    if (this.firestore && userId) {
      try {
        const id = encodeURIComponent(newAssignee.name);
        const docRef = doc(this.firestore, `users/${userId}/assignees`, id);
        await setDoc(docRef, newAssignee); // wait for Firestore
        this.saveAssigneesLocal(updated); // then update local
        return { success: true, message: 'Assignee added successfully' };
      } catch (err) {
        console.error('Failed to add assignee to Firestore:', err);
        return { success: false, message: 'Failed to add assignee. Please try again.' };
      }
    }

    this.saveAssigneesLocal(updated);
    return { success: true, message: 'Assignee added locally' };
  }

  async removeAssignee(
    name: string,
    userId?: string
  ): Promise<{ success: boolean; message: string }> {
    const assignees = this.getAllAssignees();

    const target = assignees.find((a) => a.name === name);
    if (target?.locked) {
      return { success: false, message: 'You cannot remove the primary assignee' };
    }

    const exists = assignees.some((a) => a.name === name);
    if (!exists) return { success: false, message: 'Assignee not found' };

    const filtered = assignees.filter((a) => a.name !== name);

    if (this.firestore && userId) {
      try {
        const docId = encodeURIComponent(name);
        const docRef = doc(this.firestore, `users/${userId}/assignees`, docId);
        await deleteDoc(docRef); 
        this.saveAssigneesLocal(filtered); 
        return { success: true, message: 'Assignee removed successfully' };
      } catch (err) {
        console.error('Failed to delete assignee in Firestore:', err);
        return { success: false, message: 'Failed to remove assignee. Please try again.' };
      }
    }

  
    this.saveAssigneesLocal(filtered);
    return { success: true, message: 'Assignee removed locally' };
  }

  isDefaultAssignee(name: string): boolean {
    const a = this.getAssignee(name);
    if (a?.locked) return true;
    return this.defaultAssignees.some((d) => d.name === name);
  }

  async seedOwnerAssignee(userId: string, userName: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping seedOwnerAssignee');
      return;
    }
    const colPath = `users/${userId}/assignees`;
    const snap = await getDocs(collection(this.firestore, colPath) as any);
    if (!snap.empty) {

      const fetched: Assignee[] = [];
      snap.forEach((d) => fetched.push(d.data() as Assignee));
      this.saveAssigneesLocal(fetched);
      return;
    }

    const owner: Assignee = {
      name: userName.trim(),
      avatar: this.generateAvatar(userName),
      initials: this.generateInitials(userName),
      color: this.getRandomColor(),
      locked: true,
    };
    const id = encodeURIComponent(owner.name);
    await setDoc(doc(this.firestore, colPath, id), owner);
    this.saveAssigneesLocal([owner]);
  }

 
  async syncFromFirestore(userId: string, userName?: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping syncFromFirestore');
      return;
    }
    try {
      const colRef = collection(this.firestore, `users/${userId}/assignees`);
      const snapshot = await getDocs(colRef as any);
      const fetched: Assignee[] = [];
      snapshot.forEach((d) => fetched.push(d.data() as Assignee));

      if (!fetched || fetched.length === 0) {
        if (userName && userName.trim()) {
          await this.seedOwnerAssignee(userId, userName);
        } else {
          this.resetToDefaults();
        }
      } else {
        this.saveAssigneesLocal(fetched);
      }
    } catch (err) {
      console.error('Error syncing assignees from Firestore:', err);
      this.loadAssignees();
    }
  }


  async saveAssigneesToFirestore(userId: string, assignees: Assignee[]): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping saveAssigneesToFirestore');
      return;
    }

    try {
      const colPath = `users/${userId}/assignees`;
      const existingSnap = await getDocs(collection(this.firestore, colPath) as any);
      const existingIds = new Set<string>();
      existingSnap.forEach((d) => existingIds.add(d.id));

      const keepIds = new Set<string>();
      for (const a of assignees) {
        const id = encodeURIComponent(a.name);
        keepIds.add(id);
        const docRef = doc(this.firestore, colPath, id);
        await setDoc(docRef, a);
      }

      for (const existingId of existingIds) {
        if (!keepIds.has(existingId)) {
          const toDelete = doc(this.firestore, colPath, existingId);
          await deleteDoc(toDelete);
        }
      }

      this.saveAssigneesLocal(assignees);
    } catch (err) {
      console.error('Error saving assignees to Firestore:', err);
      this.saveAssigneesLocal(assignees);
    }
  }

  private generateAvatar(name: string): string {
    const seed = name.replace(/\s+/g, '');
    const bgColor = this.getRandomColor().replace('#', '');
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}&backgroundColor=${bgColor}`;
  }

  private generateInitials(name: string): string {
    return name
      .split(' ')
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  }

  private getRandomColor(): string {
    const colors = [
      '#8b5cf6',
      '#ec4899',
      '#06b6d4',
      '#10b981',
      '#f59e0b',
      '#ef4444',
      '#3b82f6',
      '#8b5cf6',
      '#14b8a6',
      '#f97316',
      '#84cc16',
      '#a855f7',
      '#ec4899',
      '#22c55e',
      '#eab308',
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }
}
