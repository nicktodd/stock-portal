import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Room left around the line so the end dot is never clipped. */
const PAD = 6;

/** A tiny trend line with a dot on the latest value. Decorative: the numbers sit beside it. */
@Component({
  selector: 'app-sparkline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.width]="width()" [attr.height]="height()" aria-hidden="true">
      @if (shape(); as s) {
        <path class="line spark" [attr.d]="s.path" [style.stroke]="color()" />
        <circle class="dot" [attr.cx]="s.endX" [attr.cy]="s.endY" r="4" [style.fill]="color()" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
      line-height: 0;
    }
    svg {
      display: block;
      overflow: visible;
    }
    .spark {
      stroke-width: 1.5;
    }
  `,
})
export class Sparkline {
  readonly values = input.required<readonly number[]>();
  readonly color = input('var(--series-1)');
  readonly width = input(76);
  readonly height = input(34);

  protected readonly shape = computed(() => {
    const values = this.values();
    if (values.length < 2) {
      return null;
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    const spread = max - min || 1;
    const innerWidth = this.width() - PAD * 2;
    const innerHeight = this.height() - PAD * 2;
    const x = (index: number) => PAD + (index / (values.length - 1)) * innerWidth;
    const y = (value: number) => PAD + (1 - (value - min) / spread) * innerHeight;
    const path = values
      .map(
        (value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)}`,
      )
      .join('');
    const last = values.length - 1;
    return { path, endX: x(last), endY: y(values[last]) };
  });
}
