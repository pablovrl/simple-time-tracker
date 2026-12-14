import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import {
  LucideCheck,
  LucideChevronDown,
  LucideFlame,
  LucideFlower,
  LucideGrape,
  LucideMoon,
  LucideMountain,
  LucideRose,
  LucideStars,
  LucideSun,
  LucideTerminal,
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
    LucideFlame,
    LucideFlower,
    LucideGrape,
    LucideMoon,
    LucideMountain,
    LucideRose,
    LucideStars,
    LucideSun,
    LucideTerminal,
    LucideTrees,
    LucideWaves,
  ],
  templateUrl: './theme-selector.html',
})
export class ThemeSelector {
  readonly opensUpOnDesktop = input(false);
  protected readonly theme = inject(ThemeService);
  protected readonly options = themePreferences;
}
