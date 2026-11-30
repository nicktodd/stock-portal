import { DestroyRef, ElementRef, Signal, afterNextRender, inject, signal } from '@angular/core';

/**
 * Tracks the rendered width of an element so a chart can redraw to fit its card.
 * Call from a constructor or field initialiser. Starts at 0 until the first render.
 */
export function observeWidth(element: () => ElementRef<HTMLElement>): Signal<number> {
  const width = signal(0);
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const target = element().nativeElement;
    width.set(Math.round(target.clientWidth));
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      width.set(Math.round(entries[0].contentRect.width));
    });
    observer.observe(target);
    destroyRef.onDestroy(() => observer.disconnect());
  });
  return width.asReadonly();
}

/** One line on a line chart. `values` lines up index-for-index with the chart's dates. */
export interface ChartSeries {
  readonly name: string;
  readonly color: string;
  readonly values: readonly number[];
}

/** One column on a bar chart. */
export interface ChartBar {
  /** Short label for the x axis. */
  readonly label: string;
  /** Longer description shown in the tooltip. */
  readonly detail: string;
  readonly value: number;
}

/** Space around the plot area, in pixels, shared by every chart so they line up. */
export const CHART_MARGIN = { top: 12, right: 16, bottom: 28, left: 56 } as const;

/**
 * Round axis ticks covering min..max, e.g. 0, 20, 40, 60.
 * The first and last ticks sit at or beyond the data, so they double as the axis range.
 */
export function niceTicks(min: number, max: number, target = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return [0, 1];
  }
  if (min === max) {
    const pad = Math.abs(min) * 0.01 || 1;
    min -= pad;
    max += pad;
  }
  const roughStep = (max - min) / target;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const residual = roughStep / magnitude;
  const step = (residual > 5 ? 10 : residual > 2 ? 5 : residual > 1 ? 2 : 1) * magnitude;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= end + step / 2; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }
  return ticks;
}

/** Up to `target` evenly spread positions out of `count`, always including both ends. */
export function spreadIndices(count: number, target: number): number[] {
  if (count <= 0) {
    return [];
  }
  if (count <= target || target < 2) {
    return Array.from({ length: Math.min(count, Math.max(target, 1)) }, (_, i) => i);
  }
  const indices: number[] = [];
  for (let i = 0; i < target; i++) {
    indices.push(Math.round((i * (count - 1)) / (target - 1)));
  }
  return indices;
}

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
