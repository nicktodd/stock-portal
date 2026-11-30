import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  CHART_MARGIN,
  ChartBar,
  clamp,
  niceTicks,
  observeWidth,
  spreadIndices,
} from './chart-utils';

/** Widest a column is allowed to grow, so a handful of bars never become slabs. */
const MAX_BAR_WIDTH = 24;
/** Surface-coloured gap kept between neighbouring columns. */
const BAR_GAP = 2;

/**
 * Column chart for a single series, growing from a zero baseline.
 * Each column is its own hover target; arrow keys step between columns on focus.
 */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #wrap
      class="chart"
      tabindex="0"
      role="img"
      [attr.aria-label]="label()"
      [style.height.px]="height()"
      (pointermove)="onPointer($event)"
      (pointerdown)="onPointer($event)"
      (pointerleave)="hoverIndex.set(null)"
      (focus)="onFocus()"
      (blur)="hoverIndex.set(null)"
      (keydown)="onKey($event)"
    >
      @if (view(); as v) {
        <svg [attr.width]="v.width" [attr.height]="v.height" aria-hidden="true">
          @for (tick of v.yTicks; track tick.value) {
            <line
              [class]="tick.value === 0 ? 'axis-line' : 'grid-line'"
              [attr.x1]="v.left"
              [attr.x2]="v.right"
              [attr.y1]="tick.y"
              [attr.y2]="tick.y"
            />
            <text
              class="axis-text"
              [attr.x]="v.left - 8"
              [attr.y]="tick.y"
              text-anchor="end"
              dominant-baseline="middle"
            >
              {{ tick.label }}
            </text>
          }
          @for (tick of v.xTicks; track tick.index) {
            <text
              class="axis-text"
              [attr.x]="tick.x"
              [attr.y]="v.bottom + 19"
              [attr.text-anchor]="tick.anchor"
            >
              {{ tick.label }}
            </text>
          }
          @for (column of v.columns; track column.index) {
            <path
              class="bar"
              [class.faded]="activeIndex() !== null && activeIndex() !== column.index"
              [attr.d]="column.path"
              [style.fill]="color()"
            />
          }
        </svg>
        @if (tooltip(); as tip) {
          <div
            class="chart-tooltip"
            [class.flip]="tip.flip"
            [style.left.px]="tip.x"
            [style.top.px]="v.top"
          >
            <div class="tooltip-title">{{ tip.title }}</div>
            <div class="tooltip-row">
              <span class="line-key" [style.background]="color()"></span>
              <strong>{{ tip.value }}</strong>
              <span class="tooltip-name">{{ seriesName() }}</span>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class BarChart {
  readonly bars = input.required<readonly ChartBar[]>();
  readonly color = input('var(--series-1)');
  /** What the bars measure, shown beside the value in the tooltip. */
  readonly seriesName = input('Value');
  /** Description read out by screen readers. */
  readonly label = input('');
  readonly height = input(280);
  /** Formats the value in the tooltip. */
  readonly valueFormat = input<(value: number) => string>((value) => String(value));
  /** Formats the y axis tick labels. */
  readonly axisFormat = input<(value: number) => string>((value) => String(value));

  private readonly wrap = viewChild.required<ElementRef<HTMLElement>>('wrap');
  private readonly width = observeWidth(() => this.wrap());
  protected readonly hoverIndex = signal<number | null>(null);

  /** Geometry for everything drawn: the scale, each column's outline and axis ticks. */
  protected readonly view = computed(() => {
    const width = this.width();
    const bars = this.bars();
    const count = bars.length;
    if (width < 160 || count === 0) {
      return null;
    }

    const height = this.height();
    const left = CHART_MARGIN.left;
    const right = width - CHART_MARGIN.right;
    const top = CHART_MARGIN.top;
    const bottom = height - CHART_MARGIN.bottom;

    const ticks = niceTicks(0, Math.max(...bars.map((bar) => bar.value), 1), 4);
    const high = ticks[ticks.length - 1];
    const y = (value: number) => bottom - (value / high) * (bottom - top);

    const band = (right - left) / count;
    const barWidth = clamp(band - BAR_GAP, 1, MAX_BAR_WIDTH);
    const columns = bars.map((bar, index) => {
      const centre = left + band * (index + 0.5);
      const x0 = centre - barWidth / 2;
      const x1 = centre + barWidth / 2;
      const barTop = y(bar.value);
      // Rounded at the data end, square where it meets the baseline.
      const radius = Math.max(0, Math.min(4, barWidth / 2, bottom - barTop));
      const path =
        `M${x0.toFixed(1)},${bottom}V${(barTop + radius).toFixed(1)}` +
        `Q${x0.toFixed(1)},${barTop.toFixed(1)} ${(x0 + radius).toFixed(1)},${barTop.toFixed(1)}` +
        `H${(x1 - radius).toFixed(1)}` +
        `Q${x1.toFixed(1)},${barTop.toFixed(1)} ${x1.toFixed(1)},${(barTop + radius).toFixed(1)}` +
        `V${bottom}Z`;
      return { index, centre, x0, x1, path };
    });

    const xTickCount = clamp(Math.floor((right - left) / 80), 2, 6);
    const xTicks = spreadIndices(count, xTickCount).map((index, position, all) => {
      const column = columns[index];
      const first = position === 0;
      const last = position === all.length - 1 && all.length > 1;
      return {
        index,
        x: first ? column.x0 : last ? column.x1 : column.centre,
        label: bars[index].label,
        anchor: first ? 'start' : last ? 'end' : 'middle',
      };
    });

    const axisFormat = this.axisFormat();
    const yTicks = ticks.map((value) => ({ value, y: y(value), label: axisFormat(value) }));

    return { width, height, left, right, top, bottom, count, band, columns, xTicks, yTicks };
  });

  /** The hovered column, kept inside the data when the range shrinks. */
  protected readonly activeIndex = computed(() => {
    const view = this.view();
    const index = this.hoverIndex();
    return view === null || index === null ? null : clamp(index, 0, view.count - 1);
  });

  protected readonly tooltip = computed(() => {
    const view = this.view();
    const index = this.activeIndex();
    if (view === null || index === null) {
      return null;
    }
    const bar = this.bars()[index];
    const x = view.columns[index].centre;
    return {
      x,
      title: bar.detail,
      value: this.valueFormat()(bar.value),
      flip: x > (view.left + view.right) / 2,
    };
  });

  protected onPointer(event: PointerEvent): void {
    const view = this.view();
    if (view === null) {
      return;
    }
    const bounds = this.wrap().nativeElement.getBoundingClientRect();
    const offset = event.clientX - bounds.left - view.left;
    this.hoverIndex.set(clamp(Math.floor(offset / view.band), 0, view.count - 1));
  }

  protected onFocus(): void {
    const view = this.view();
    if (view !== null && this.hoverIndex() === null) {
      this.hoverIndex.set(view.count - 1);
    }
  }

  protected onKey(event: KeyboardEvent): void {
    const view = this.view();
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (view === null || step === 0) {
      return;
    }
    event.preventDefault();
    const current = this.activeIndex() ?? view.count - 1;
    this.hoverIndex.set(clamp(current + step, 0, view.count - 1));
  }
}
