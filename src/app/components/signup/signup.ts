import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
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
import { ColumnService } from '../../services/column.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-signup',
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
  templateUrl: './signup.html',
  styleUrls: ['./signup.css'],
})
export class Signup implements OnInit {
  private readonly NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
  private readonly PASSWORD_PATTERN =
    /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

  signupForm!: FormGroup;
  isLoading = false;
  hidePassword = true;
  hideConfirmPassword = true;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private notification: NotificationService,
    private avatarService: AvatarService,
    private themeService: ThemeService,
    private columnService: ColumnService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.signupForm = this.fb.group(
      {
        name: [
          '',
          [
            Validators.required,
            Validators.minLength(2),
            Validators.maxLength(50),
            Validators.pattern(this.NAME_PATTERN),
          ],
        ],
        email: ['', [Validators.required, Validators.email]],
        password: [
          '',
          [Validators.required, Validators.minLength(8), Validators.pattern(this.PASSWORD_PATTERN)],
        ],
        confirmPassword: ['', [Validators.required]],
      },
      {
        validators: this.passwordMatchValidator,
      }
    );
  }

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password');
    const confirmPassword = control.get('confirmPassword');

    if (!password || !confirmPassword) {
      return null;
    }

    return password.value === confirmPassword.value ? null : { passwordMismatch: true };
  }

  onSubmit(): void {
    if (this.signupForm.valid && !this.isLoading) {
      this.isLoading = true;
      const raw = this.signupForm.value;
      const name = (raw.name || '').trim();
      const email = (raw.email || '').trim();
      const password = raw.password;

      this.authService.signup(name, email, password).subscribe({
        next: async () => {
          try {
            const user = await firstValueFrom(this.authService.currentUser$);
            if (user?.id) {
              // Seed only assignee and theme - NO default columns
              await Promise.all([
                this.avatarService.seedOwnerAssignee(user.id, name),
                this.themeService.seedDefaultTheme(user.id),
                this.columnService.initializeEmptyBoard(user.id),
              ]);
            }

            this.isLoading = false;
            this.cdr.detectChanges();
            this.notification.show('Account created successfully!', 'success');
            this.router.navigate(['/dashboard']);
          } catch (e) {
            console.warn('Seeding user data failed or skipped', e);
            this.isLoading = false;
            this.cdr.detectChanges();
            this.notification.show(
              'Account created but failed to initialize some data.',
              'warning'
            );
            this.router.navigate(['/dashboard']);
          }
        },
        error: (error) => {
          setTimeout(() => {
            this.isLoading = false;
            this.cdr.detectChanges();

            let errorMessage = 'Signup failed. Please try again.';

            const errorCode = error?.code || '';

            if (errorCode === 'auth/email-already-in-use') {
              errorMessage =
                'This email is already registered. Please use a different email or login.';
            } else if (errorCode === 'auth/invalid-email') {
              errorMessage = 'Invalid email address. Please check and try again.';
            } else if (errorCode === 'auth/weak-password') {
              errorMessage = 'Password is too weak. Please use a stronger password.';
            } else if (errorCode === 'auth/operation-not-allowed') {
              errorMessage = 'Email/password accounts are not enabled. Please contact support.';
            } else if (errorCode === 'auth/network-request-failed') {
              errorMessage = 'Network error. Please check your internet connection.';
            } else if (errorCode === 'auth/too-many-requests') {
              errorMessage = 'Too many signup attempts. Please try again later.';
            }

            this.notification.show(errorMessage, 'error');
          }, 0);
        },
      });
    } else {
      this.markFormGroupTouched(this.signupForm);
    }
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach((key) => {
      const control = formGroup.get(key);
      control?.markAsTouched();
    });
  }

  getErrorMessage(fieldName: string): string {
    const control = this.signupForm.get(fieldName);

    if (!control) return '';

    if (control.hasError('required')) {
      return `${fieldName.charAt(0).toUpperCase() + fieldName.slice(1)} is required`;
    }

    if (fieldName === 'email' && control.hasError('email')) {
      return 'Please enter a valid email address';
    }

    if (control.hasError('minlength')) {
      const minLength = control.getError('minlength').requiredLength;
      return `${
        fieldName.charAt(0).toUpperCase() + fieldName.slice(1)
      } must be at least ${minLength} characters`;
    }

    if (control.hasError('maxlength')) {
      const maxLength = control.getError('maxlength').requiredLength;
      return `${
        fieldName.charAt(0).toUpperCase() + fieldName.slice(1)
      } cannot exceed ${maxLength} characters`;
    }

    if (fieldName === 'name' && control.hasError('pattern')) {
      return 'Name can contain only letters with single spaces (no numbers or special characters)';
    }

    if (fieldName === 'password' && control.hasError('pattern')) {
      return 'Password must be 8+ chars with 1 uppercase, 1 number, and 1 special character';
    }

    if (fieldName === 'confirmPassword' && this.signupForm.hasError('passwordMismatch')) {
      return 'Passwords do not match';
    }

    return '';
  }

  togglePasswordVisibility(field: 'password' | 'confirmPassword'): void {
    if (field === 'password') {
      this.hidePassword = !this.hidePassword;
    } else {
      this.hideConfirmPassword = !this.hideConfirmPassword;
    }
  }
}
