import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';

const storageKey = 'theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly systemColorScheme = this.window?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly systemPrefersDark = signal(this.systemColorScheme?.matches ?? false);
  private readonly selectedPreference = signal<ThemePreference>(this.readPreference());

  readonly preference = this.selectedPreference.asReadonly();
  readonly activeTheme = computed(() => {
    const preference = this.preference();
    return preference === 'system' ? (this.systemPrefersDark() ? 'dark' : 'light') : preference;
  });

  constructor() {
    const colorScheme = this.systemColorScheme;
    if (colorScheme) {
      const onChange = (event: MediaQueryListEvent) => this.systemPrefersDark.set(event.matches);
      colorScheme.addEventListener('change', onChange);
      inject(DestroyRef).onDestroy(() => colorScheme.removeEventListener('change', onChange));
    }

    effect(() => {
      this.document.documentElement.dataset['theme'] = this.activeTheme();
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
      if (preference === 'light' || preference === 'dark') return preference;
    } catch {
      // Fall back to the system theme when storage is unavailable.
    }
    return 'system';
  }
}
