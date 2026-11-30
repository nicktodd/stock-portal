import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatPercent } from './format';

/** A signed percentage change with an up or down arrow, so direction never relies on colour alone. */
@Component({
  selector: 'app-delta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="delta" [class.up]="ratio() > 0" [class.down]="ratio() < 0">
      <span class="delta-icon" aria-hidden="true">{{ icon() }}</span>{{ text() }}
    </span>
  `,
})
export class Delta {
  /** The change as a ratio: 0.0124 shows as +1.24%. */
  readonly ratio = input.required<number>();

  protected readonly icon = computed(() => (this.ratio() > 0 ? '▲' : this.ratio() < 0 ? '▼' : '–'));
  protected readonly text = computed(() => formatPercent(this.ratio()));
}
