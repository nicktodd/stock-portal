import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { formatDay, formatFullDate, formatMonth } from '../format';
import {
  CHART_MARGIN,
  ChartSeries,
  clamp,
  niceTicks,
  observeWidth,
  spreadIndices,
} from './chart-utils';

/**
 * Line chart over a shared run of dates. One or many series, with a legend for
 * two or more, a crosshair that snaps to the nearest day, and a tooltip listing
 * every series at that day. Arrow keys move the crosshair when the chart has focus.
 */
@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (series().length > 1) {
      <ul class="legend">
        @for (item of series(); track item.name) {
          <li [class.current]="item.name === highlight()">
            <span class="line-key" [style.background]="item.color"></span>{{ item.name }}
          </li>
        }
      </ul>
    }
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
              [class]="tick.baseline ? 'axis-line' : 'grid-line'"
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
          @for (line of v.lines; track line.name) {
            @if (area()) {
              <path class="area" [attr.d]="line.areaPath" [style.fill]="line.color" />
            }
            <path
              class="line"
              [class.dimmed]="line.dimmed"
              [attr.d]="line.path"
              [style.stroke]="line.color"
            />
          }
          @if (tooltip(); as tip) {
            <line
              class="crosshair"
              [attr.x1]="tip.x"
              [attr.x2]="tip.x"
              [attr.y1]="v.top"
              [attr.y2]="v.bottom"
            />
          }
          @for (marker of markers(); track marker.name) {
            <circle
              class="dot"
              [class.dimmed]="marker.dimmed"
              [attr.cx]="marker.x"
              [attr.cy]="marker.y"
              r="5"
              [style.fill]="marker.color"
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
            @for (row of tip.rows; track row.name) {
              <div class="tooltip-row">
                <span class="line-key" [style.background]="row.color"></span>
                <strong>{{ row.value }}</strong>
                <span class="tooltip-name">{{ row.name }}</span>
              </div>
            }
          </div>
        }
      }
    </div>
  `,
})
export class LineChart {
  /** The x axis: one date per data point, oldest first. */
  readonly dates = input.required<readonly Date[]>();
  readonly series = input.required<readonly ChartSeries[]>();
  /** Description read out by screen readers. */
  readonly label = input('');
  readonly height = input(280);
  /** Fill a light wash under each line. Best with a single series. */
  readonly area = input(false);
  /** Name of a series to bring forward; the others are dimmed. */
  readonly highlight = input<string | null>(null);
  /** A value to always keep in view and draw as a firmer rule, e.g. 0 for % change. */
  readonly baseline = input<number | null>(null);
  /** Formats values in the tooltip. */
  readonly valueFormat = input<(value: number) => string>((value) => value.toFixed(2));
  /** Formats the y axis tick labels. */
  readonly axisFormat = input<(value: number) => string>((value) => String(value));

  private readonly wrap = viewChild.required<ElementRef<HTMLElement>>('wrap');
  private readonly width = observeWidth(() => this.wrap());
  protected readonly hoverIndex = signal<number | null>(null);

  /** Geometry for everything drawn: scales, line paths and axis ticks. */
  protected readonly view = computed(() => {
    const width = this.width();
    const dates = this.dates();
    const series = this.series();
    const count = dates.length;
    if (width < 160 || count < 2 || series.length === 0) {
      return null;
    }

    const height = this.height();
    const left = CHART_MARGIN.left;
    const right = width - CHART_MARGIN.right;
    const top = CHART_MARGIN.top;
    const bottom = height - CHART_MARGIN.bottom;

    let min = Infinity;
    let max = -Infinity;
    for (const item of series) {
      for (const value of item.values) {
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }
    const baseline = this.baseline();
    if (baseline !== null) {
      min = Math.min(min, baseline);
      max = Math.max(max, baseline);
    }

    const ticks = niceTicks(min, max);
    const low = ticks[0];
    const high = ticks[ticks.length - 1];
    const x = (index: number) => left + (index / (count - 1)) * (right - left);
    const y = (value: number) => bottom - ((value - low) / (high - low)) * (bottom - top);

    const highlight = this.highlight();
    const lines = series.map((item) => {
      const path = item.values
        .map(
          (value, index) =>
            `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)}`,
        )
        .join('');
      return {
        name: item.name,
        color: item.color,
        path,
        areaPath: `${path}L${right},${bottom}L${left},${bottom}Z`,
        dimmed: highlight !== null && item.name !== highlight,
      };
    });
    // Draw the highlighted line last so it sits on top of the others.
    lines.sort((a, b) => Number(!a.dimmed) - Number(!b.dimmed));

    const spanDays = (dates[count - 1].getTime() - dates[0].getTime()) / 86_400_000;
    const dateLabel = spanDays > 200 ? formatMonth : formatDay;
    const xTickCount = clamp(Math.floor((right - left) / 90), 2, 7);
    const xTicks = spreadIndices(count, xTickCount).map((index, position, all) => ({
      index,
      x: x(index),
      label: dateLabel(dates[index]),
      anchor: position === 0 ? 'start' : position === all.length - 1 ? 'end' : 'middle',
    }));

    const axisFormat = this.axisFormat();
    const yTicks = ticks.map((value) => ({
      value,
      y: y(value),
      label: axisFormat(value),
      baseline: value === baseline,
    }));

    return { width, height, left, right, top, bottom, count, x, y, lines, xTicks, yTicks };
  });

  /** The hovered day, kept inside the data when the range shrinks. */
  private readonly activeIndex = computed(() => {
    const view = this.view();
    const index = this.hoverIndex();
    return view === null || index === null ? null : clamp(index, 0, view.count - 1);
  });

  /** A dot per series: at the hovered day, or at the latest value when idle. */
  protected readonly markers = computed(() => {
    const view = this.view();
    if (view === null) {
      return [];
    }
    const active = this.activeIndex();
    const index = active ?? view.count - 1;
    const highlight = this.highlight();
    return this.series()
      .filter((item) => index < item.values.length)
      .map((item) => ({
        name: item.name,
        color: item.color,
        x: view.x(index),
        y: view.y(item.values[index]),
        dimmed: active === null && highlight !== null && item.name !== highlight,
      }));
  });

  protected readonly tooltip = computed(() => {
    const view = this.view();
    const index = this.activeIndex();
    if (view === null || index === null) {
      return null;
    }
    const format = this.valueFormat();
    const rows = this.series()
      .filter((item) => index < item.values.length)
      .map((item) => ({
        name: item.name,
        color: item.color,
        amount: item.values[index],
        value: format(item.values[index]),
      }))
      .sort((a, b) => b.amount - a.amount);
    const x = view.x(index);
    return {
      x,
      title: formatFullDate(this.dates()[index]),
      rows,
      flip: x > (view.left + view.right) / 2,
    };
  });

  protected onPointer(event: PointerEvent): void {
    const view = this.view();
    if (view === null) {
      return;
    }
    const bounds = this.wrap().nativeElement.getBoundingClientRect();
    const ratio = (event.clientX - bounds.left - view.left) / (view.right - view.left);
    this.hoverIndex.set(clamp(Math.round(ratio * (view.count - 1)), 0, view.count - 1));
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
