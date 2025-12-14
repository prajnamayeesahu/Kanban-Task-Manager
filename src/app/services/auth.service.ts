import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, from, firstValueFrom } from 'rxjs';
import { map, catchError, tap, filter } from 'rxjs/operators';
import { Router } from '@angular/router';
import {
  Auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  updateProfile,
} from '@angular/fire/auth';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  private authStateInitialized = new BehaviorSubject<boolean>(false);
  public authStateInitialized$ = this.authStateInitialized.asObservable();

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private auth: Auth,
    private router: Router
  ) {
    // Listen to Firebase auth state changes
    if (isPlatformBrowser(this.platformId)) {
      onAuthStateChanged(this.auth, (firebaseUser) => {
        if (firebaseUser) {
          const user: User = {
            id: firebaseUser.uid,
            name: firebaseUser.displayName || this.extractNameFromEmail(firebaseUser.email || ''),
            email: firebaseUser.email || '',
            avatar: this.generateAvatar(firebaseUser.displayName || firebaseUser.email || ''),
          };
          this.currentUserSubject.next(user);
        } else {
          this.currentUserSubject.next(null);
          this.clearLocalCache();
        }

        // Mark auth state as initialized
        if (!this.authStateInitialized.value) {
          this.authStateInitialized.next(true);
        }
      });
    } else {
      // For SSR, mark as initialized immediately
      this.authStateInitialized.next(true);
    }
  }

  private clearLocalCache(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      // Clear app-related caches to avoid cross-account collisions
      localStorage.removeItem('kanban-assignees');
      localStorage.removeItem('kanban-board-columns');
      localStorage.removeItem('theme');
    } catch (err) {
      console.error('Failed clearing localStorage', err);
    }
  }

  login(email: string, password: string): Observable<User> {
    return from(signInWithEmailAndPassword(this.auth, email, password)).pipe(
      map((credential) => {
        const firebaseUser = credential.user;
        const user: User = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || this.extractNameFromEmail(email),
          email: firebaseUser.email || email,
          avatar: this.generateAvatar(firebaseUser.displayName || email),
        };
        this.currentUserSubject.next(user);
        return user;
      }),
      catchError((error) => {
        console.error('Login error:', error);
        throw error;
      })
    );
  }

  signup(name: string, email: string, password: string): Observable<User> {
    return from(createUserWithEmailAndPassword(this.auth, email, password)).pipe(
      tap((credential) => {
        // Update user profile with display name
        updateProfile(credential.user, { displayName: name });
      }),
      map((credential) => {
        const firebaseUser = credential.user;
        const user: User = {
          id: firebaseUser.uid,
          name: name,
          email: firebaseUser.email || email,
          avatar: this.generateAvatar(name),
        };
        this.currentUserSubject.next(user);
        return user;
      }),
      catchError((error) => {
        console.error('Signup error:', error);
        throw error;
      })
    );
  }

  logout(): Observable<void> {
    return from(signOut(this.auth)).pipe(
      tap(() => {
        this.currentUserSubject.next(null);
        this.clearLocalCache();
        this.router.navigate(['/login']);
      }),
      catchError((error) => {
        console.error('Logout error:', error);
        throw error;
      })
    );
  }

  isAuthenticated(): Observable<boolean> {
    return this.currentUser$.pipe(map((user) => user !== null));
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  // Wait for auth state to be initialized
  async waitForAuthInit(): Promise<void> {
    if (this.authStateInitialized.value) {
      return;
    }

    await firstValueFrom(
      this.authStateInitialized$.pipe(filter((initialized) => initialized === true))
    );
  }

  private extractNameFromEmail(email: string): string {
    return email.split('@')[0].replace(/[._-]/g, ' ');
  }

  private generateAvatar(name: string): string {
    const initials = name
      .split(' ')
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .substr(0, 2);
    return initials;
  }
}
