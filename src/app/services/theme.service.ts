import { Injectable, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject } from 'rxjs';
import { Firestore, doc, getDoc, setDoc } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private isDarkMode = new BehaviorSubject<boolean>(false);
  public isDarkMode$ = this.isDarkMode.asObservable();
  private isBrowser: boolean;

  constructor(@Inject(PLATFORM_ID) private platformId: Object, private firestore?: Firestore) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    this.initializeTheme();
  }

  private initializeTheme(): void {
    if (!this.isBrowser) {
      return;
    }

    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    const isDark = savedTheme ? savedTheme === 'dark' : prefersDark;
    this.setTheme(isDark);
  }

  toggleTheme(userId?: string): void {
    const newTheme = !this.isDarkMode.value;
    this.setTheme(newTheme, userId);
  }

  private setTheme(isDark: boolean, userId?: string): void {
    if (!this.isBrowser) {
      return;
    }

    this.isDarkMode.next(isDark);

    if (isDark) {
      document.documentElement.classList.add('dark-mode');
      document.documentElement.classList.remove('light-mode');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.add('light-mode');
      document.documentElement.classList.remove('dark-mode');
      localStorage.setItem('theme', 'light');
    }

    // Save to Firestore if userId provided
    if (this.firestore && userId) {
      this.saveThemeToFirestore(userId, isDark ? 'dark' : 'light').catch((err) =>
        console.error('Failed to save theme to Firestore:', err)
      );
    }
  }

  getCurrentTheme(): boolean {
    return this.isDarkMode.value;
  }


  async saveThemeToFirestore(userId: string, theme: 'light' | 'dark'): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping saveThemeToFirestore');
      return;
    }

    try {
      const docRef = doc(this.firestore, `users/${userId}/preferences`, 'theme');
      await setDoc(docRef, { theme, updatedAt: new Date() });
      localStorage.setItem('theme', theme);
    } catch (err) {
      console.error('Error saving theme to Firestore:', err);
    }
  }


  async syncFromFirestore(userId: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping syncFromFirestore');
      return;
    }

    try {
      const docRef = doc(this.firestore, `users/${userId}/preferences`, 'theme');
      const snapshot = await getDoc(docRef);

      if (snapshot.exists()) {
        const data = snapshot.data();
        const theme = data['theme'] as 'light' | 'dark';
        this.setTheme(theme === 'dark', userId);
      } else {
        await this.saveThemeToFirestore(userId, 'light');
        this.setTheme(false); // light mode
      }
    } catch (err) {
      console.error('Error syncing theme from Firestore:', err);
      this.initializeTheme();
    }
  }

 
  async seedDefaultTheme(userId: string): Promise<void> {
    if (!this.firestore) {
      console.warn('Firestore not available - skipping seedDefaultTheme');
      return;
    }

    try {
      const docRef = doc(this.firestore, `users/${userId}/preferences`, 'theme');
      const snapshot = await getDoc(docRef);

      if (!snapshot.exists()) {
        await this.saveThemeToFirestore(userId, 'light');
        this.setTheme(false); 
      }
    } catch (err) {
      console.error('Error seeding default theme:', err);
    }
  }
}
