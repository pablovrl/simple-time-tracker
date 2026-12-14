import { DOCUMENT } from '@angular/common';
import { afterNextRender, effect, inject, Injectable, Injector, signal } from '@angular/core';

export const themePreferences = [
  'paper',
  'graphite',
  'ocean',
  'sand',
  'forest',
  'plum',
  'midnight',
  'rose',
  'amber',
  'terminal',
  'lavender',
] as const;
export type ThemePreference = (typeof themePreferences)[number];

const storageKey = 'theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly selectedPreference = signal<ThemePreference>(this.readPreference());

  readonly preference = this.selectedPreference.asReadonly();

  constructor() {
    effect(() => {
      this.document.documentElement.dataset['theme'] = this.preference();
    });
  }

  setPreference(preference: ThemePreference, trigger: HTMLElement) {
    if (preference === this.preference()) return;

    const reduceMotion = this.window?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!this.document.startViewTransition || reduceMotion) {
      this.applyPreference(preference);
      return;
    }

    const root = this.document.documentElement;
    const bounds = trigger.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const radius = Math.hypot(
      Math.max(x, root.clientWidth - x),
      Math.max(y, root.clientHeight - y),
    );
    root.style.setProperty('--theme-reveal-origin', `${x}px ${y}px`);
    root.style.setProperty('--theme-reveal-radius', `${radius}px`);

    const transition = this.document.startViewTransition(() => {
      this.applyPreference(preference);
      return new Promise<void>((resolve) => {
        afterNextRender(() => resolve(), { injector: this.injector });
      });
    });
    // The preference still changes if the browser skips the animation.
    void transition.ready.catch(() => {});
  }

  private applyPreference(preference: ThemePreference) {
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
