import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Sparkline } from './charts/sparkline';
import { Delta } from './delta';
import { formatPrice } from './format';
import { StockRow } from './stock-view';

/** Summary tile for one stock: price, change over the range and a trend line. Click to select. */
@Component({
  selector: 'app-stock-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Sparkline, Delta],
  template: `
    <button
      type="button"
      class="tile"
      [class.selected]="selected()"
      [attr.aria-pressed]="selected()"
      (click)="pick.emit()"
    >
      <span class="tile-head">
        <span class="tile-ticker">
          <span class="swatch" [style.background]="row().color"></span>{{ row().ticker }}
        </span>
        <app-sparkline [values]="closes()" [color]="row().color" [height]="30" />
      </span>
      <span class="tile-name">{{ row().name }}</span>
      <span class="tile-value">{{ price() }}</span>
      <span class="tile-change">
        <app-delta [ratio]="row().rangeChangeRatio" />
        <span class="tile-period">{{ period() }}</span>
      </span>
    </button>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .tile {
      display: flex;
      flex-direction: column;
      gap: 2px;
      width: 100%;
      padding: 14px 16px;
      text-align: left;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      cursor: pointer;
      transition:
        border-color 0.12s,
        box-shadow 0.12s;
    }
    .tile:hover {
      border-color: var(--axis);
    }
    .tile:focus-visible {
      outline: 2px solid var(--series-1);
      outline-offset: 2px;
    }
    .tile.selected {
      border-color: var(--ink);
      box-shadow: inset 0 0 0 1px var(--ink);
    }
    .tile-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .tile-ticker {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }
    .tile-name {
      overflow: hidden;
      color: var(--ink-2);
      font-size: 12px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .tile-value {
      margin-top: 4px;
      font-size: 22px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .tile-change {
      display: flex;
      align-items: baseline;
      gap: 6px;
      font-size: 13px;
    }
    .tile-period {
      color: var(--muted);
      font-size: 12px;
    }
  `,
})
export class StockTile {
  readonly row = input.required<StockRow>();
  readonly selected = input(false);
  /** Short name of the range the change covers, e.g. "3M". */
  readonly period = input('');
  readonly pick = output<void>();

  protected readonly price = computed(() => formatPrice(this.row().price));
  protected readonly closes = computed(() => this.row().slice.map((point) => point.close));
}
