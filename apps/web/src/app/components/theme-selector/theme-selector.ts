import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import {
  LucideCheck,
  LucideChevronDown,
  LucideGrape,
  LucideMoon,
  LucideMountain,
  LucideStars,
  LucideSun,
  LucideTrees,
  LucideWaves,
} from '@lucide/angular';
import { themePreferences, ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-theme-selector',
  imports: [
    NgTemplateOutlet,
    LucideCheck,
    LucideChevronDown,
    LucideGrape,
    LucideMoon,
    LucideMountain,
    LucideStars,
    LucideSun,
    LucideTrees,
    LucideWaves,
  ],
  templateUrl: './theme-selector.html',
})
export class ThemeSelector {
  protected readonly theme = inject(ThemeService);
  protected readonly options = themePreferences;
}
