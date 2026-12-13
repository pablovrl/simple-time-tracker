import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';

export const themePreferences = [
  'paper',
  'graphite',
  'ocean',
  'sand',
  'forest',
  'plum',
  'midnight',
] as const;
export type ThemePreference = (typeof themePreferences)[number];

const storageKey = 'theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly selectedPreference = signal<ThemePreference>(this.readPreference());

  readonly preference = this.selectedPreference.asReadonly();

  constructor() {
    effect(() => {
      this.document.documentElement.dataset['theme'] = this.preference();
    });
  }

  setPreference(preference: ThemePreference) {
    this.selectedPreference.set(preference);
    try {
      this.window?.localStorage.setItem(storageKey, preference);
    } catch {
      // Keep the selected theme for this session when storage is unavailable.
    }
  }

  private readPreference(): ThemePreference {
    try {
      const preference = this.window?.localStorage.getItem(storageKey);
      return themePreferences.find((theme) => theme === preference) ?? 'paper';
    } catch {
      return 'paper';
    }
  }
}
