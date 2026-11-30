import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { EcommerceStore, Product } from '../../store/ecommerce.store';

interface AdminApiResponse {
  error?: string;
  token?: string;
}

interface ProductForm {
  name: string;
  price: number | null;
  originalPrice: number | null;
  imageURL: string;
  badge: 'New' | 'Bestseller' | 'Sale' | '';
  category: string;
  inStock: boolean;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin.html',
  styleUrls: ['./admin.css']
})
export class AdminComponent implements OnInit {
  private readonly ADMIN_SESSION_KEY = 'nextbloom_admin_token';
  readonly store = inject(EcommerceStore);

  usernameInput = '';
  passwordInput = '';
  loginError = '';
  actionMessage = '';
  isAuthenticated = false;
  isCheckingSession = true;

  form: ProductForm = this.createEmptyForm();

  ngOnInit(): void {
    void this.restoreSession();
  }

  async login(): Promise<void> {
    this.loginError = '';

    try {
      const response = await fetch(`${environment.apiBaseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: this.usernameInput.trim(),
          password: this.passwordInput
        })
      });
      const result = await response.json() as AdminApiResponse;

      if (!response.ok) {
        this.loginError = result.error ?? 'Admin sign-in failed.';
        return;
      }

      if (typeof result.token !== 'string' || !result.token) {
        throw new Error('Admin sign-in response did not contain a session token.');
      }

      sessionStorage.setItem(this.ADMIN_SESSION_KEY, result.token);
      this.isAuthenticated = true;
      this.usernameInput = '';
      this.passwordInput = '';
    } catch (error) {
      console.error('Admin sign-in failed:', error);
      this.loginError = 'Unable to reach the admin sign-in service. Please try again.';
    }
  }

  logout(): void {
    this.isAuthenticated = false;
    sessionStorage.removeItem(this.ADMIN_SESSION_KEY);
    this.actionMessage = '';
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.form.imageURL = reader.result;
      }
    };

    reader.readAsDataURL(file);
  }

  async addProduct(): Promise<void> {
    this.actionMessage = '';

    if (!this.form.name.trim() || !this.form.category.trim()) {
      this.actionMessage = 'Product name and category are required.';
      return;
    }

    if (this.form.price === null || this.form.price <= 0) {
      this.actionMessage = 'Price must be a valid number greater than 0.';
      return;
    }

    if (!this.form.imageURL.trim()) {
      this.actionMessage = 'Please provide an image URL or upload an image.';
      return;
    }

    if (!await this.verifySession()) {
      return;
    }

    this.store.addProduct({
      name: this.form.name.trim(),
      price: Number(this.form.price),
      originalPrice: this.form.originalPrice ? Number(this.form.originalPrice) : undefined,
      imageURL: this.form.imageURL.trim(),
      badge: this.form.badge,
      category: this.form.category.trim(),
      inStock: this.form.inStock
    });

    this.form = this.createEmptyForm();
    this.actionMessage = 'Product added successfully.';
  }

  async deleteProduct(product: Product): Promise<void> {
    const confirmed = window.confirm(`Delete "${product.name}" from catalog?`);
    if (!confirmed) {
      return;
    }

    if (!await this.verifySession()) {
      return;
    }

    this.store.removeProduct(product.id);
    this.actionMessage = 'Product deleted successfully.';
  }

  private async restoreSession(): Promise<void> {
    const token = sessionStorage.getItem(this.ADMIN_SESSION_KEY);
    if (!token) {
      this.isCheckingSession = false;
      return;
    }

    try {
      const response = await fetch(`${environment.apiBaseUrl}/api/admin/session`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        this.isAuthenticated = true;
      } else {
        sessionStorage.removeItem(this.ADMIN_SESSION_KEY);
        this.loginError = response.status === 401
          ? 'Your admin session has expired. Please sign in again.'
          : 'Unable to verify the admin session. Please sign in again.';
      }
    } catch (error) {
      console.error('Admin session verification failed:', error);
      this.loginError = 'Unable to reach the admin sign-in service. Please try again.';
    } finally {
      this.isCheckingSession = false;
    }
  }

  private async verifySession(): Promise<boolean> {
    const token = sessionStorage.getItem(this.ADMIN_SESSION_KEY);
    if (!token) {
      this.logout();
      this.loginError = 'Please sign in again to continue.';
      return false;
    }

    try {
      const response = await fetch(`${environment.apiBaseUrl}/api/admin/session`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        return true;
      }

      if (response.status === 401) {
        this.logout();
        this.loginError = 'Your admin session has expired. Please sign in again.';
      } else {
        this.actionMessage = 'Admin authentication is unavailable. Please try again later.';
      }

      return false;
    } catch (error) {
      console.error('Admin session verification failed:', error);
      this.actionMessage = 'Unable to verify your admin session. Please try again.';
      return false;
    }
  }

  private createEmptyForm(): ProductForm {
    return {
      name: '',
      price: null,
      originalPrice: null,
      imageURL: '',
      badge: '',
      category: 'Beaded Bracelets',
      inStock: true
    };
  }
}
