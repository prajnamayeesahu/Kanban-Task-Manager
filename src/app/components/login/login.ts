import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { AvatarService } from '../../services/avatar.service';
import { ThemeService } from '../../services/theme.service';
import { TaskService } from '../../services/task.service';
import { ColumnService } from '../../services/column.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
})
export class Login implements OnInit {
  loginForm!: FormGroup;
  isLoading = false;
  hidePassword = true;

  // Password: min 8, at least 1 uppercase, 1 number, 1 special char
  private readonly PASSWORD_PATTERN =
    /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private notification: NotificationService,
    private avatarService: AvatarService,
    private themeService: ThemeService,
    private taskService: TaskService,
    private columnService: ColumnService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: [
        '',
        [Validators.required, Validators.minLength(8), Validators.pattern(this.PASSWORD_PATTERN)],
      ],
    });
  }

  ngAfterViewInit() {
  // Delay to ensure Material label animation initializes
  setTimeout(() => {
    this.loginForm.updateValueAndValidity();
  }, 100);
}



  onSubmit(): void {
    if (this.loginForm.valid && !this.isLoading) {
      this.isLoading = true;
      const { email, password } = this.loginForm.value;

      this.authService.login(email, password).subscribe({
        next: async (user) => {
          try {
            // Sync all user data from Firestore
            await Promise.all([
              this.avatarService.syncFromFirestore(user.id, user.name),
              this.themeService.syncFromFirestore(user.id),
              this.columnService.syncFromFirestore(user.id),
            ]);

            this.isLoading = false;
            this.cdr.detectChanges();
            this.notification.show(`Welcome back, ${user.name}!`, 'success');
            this.router.navigate(['/dashboard']);
          } catch (err) {
            console.error('Failed to sync user data from Firestore:', err);
            this.isLoading = false;
            this.cdr.detectChanges();
            this.notification.show('Login successful but failed to sync some data.', 'warning');
            this.router.navigate(['/dashboard']);
          }
        },
        error: (error) => {
          // Use setTimeout to avoid ExpressionChangedAfterItHasBeenCheckedError
          setTimeout(() => {
            this.isLoading = false;
            this.cdr.detectChanges();

            let errorMessage = 'Login failed. Please try again.';

            // Check for auth/invalid-credential
            const errorCode = error?.code || '';

            if (errorCode === 'auth/invalid-credential') {
              errorMessage = 'Invalid email or password. Please check your credentials.';
            } else if (errorCode === 'auth/user-not-found') {
              errorMessage = 'No account found with this email.';
            } else if (errorCode === 'auth/wrong-password') {
              errorMessage = 'Incorrect password.';
            } else if (errorCode === 'auth/invalid-email') {
              errorMessage = 'Invalid email address.';
            } else if (errorCode === 'auth/too-many-requests') {
              errorMessage = 'Too many attempts. Please try again later.';
            }

            this.notification.show(errorMessage, 'error');
          }, 0);
        },
      });
    } else {
      this.markFormGroupTouched(this.loginForm);
    }
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach((key) => {
      const control = formGroup.get(key);
      control?.markAsTouched();
    });
  }

  getErrorMessage(fieldName: string): string {
    const control = this.loginForm.get(fieldName);
    if (control?.hasError('required')) {
      return `${fieldName.charAt(0).toUpperCase() + fieldName.slice(1)} is required`;
    }
    if (fieldName === 'email' && control?.hasError('email')) {
      return 'Please enter a valid email address';
    }
    if (fieldName === 'password' && control?.hasError('minlength')) {
      return 'Password must be at least 8 characters';
    }
    if (fieldName === 'password' && control?.hasError('pattern')) {
      return 'Password must include 1 uppercase, 1 number, and 1 special character';
    }
    return '';
  }

  togglePasswordVisibility(): void {
    this.hidePassword = !this.hidePassword;
  }
}
