import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Delta } from './delta';
import { formatCompact, formatPrice } from './format';
import { StockRow } from './stock-view';

/** The watchlist as a table: every figure the tiles and charts show, in rows. Click a row to select. */
@Component({
  selector: 'app-watchlist',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Delta],
  template: `
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Stock</th>
            <th scope="col">Sector</th>
            <th scope="col" class="num">Last price</th>
            <th scope="col" class="num">Today</th>
            <th scope="col" class="num">{{ period() }} change</th>
            <th scope="col" class="num">Volume today</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.ticker) {
            <tr [class.selected]="row.ticker === selected()" (click)="pick.emit(row.ticker)">
              <th scope="row">
                <button type="button" class="stock" [attr.aria-pressed]="row.ticker === selected()">
                  <span class="swatch" [style.background]="row.color"></span>
                  <span class="ticker">{{ row.ticker }}</span>
                  <span class="name">{{ row.name }}</span>
                </button>
              </th>
              <td>{{ row.sector }}</td>
              <td class="num">{{ formatPrice(row.price) }}</td>
              <td class="num"><app-delta [ratio]="row.dayChangeRatio" /></td>
              <td class="num"><app-delta [ratio]="row.rangeChangeRatio" /></td>
              <td class="num">{{ formatCompact(row.volume) }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      min-width: 620px;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 10px 12px;
      text-align: left;
      white-space: nowrap;
      border-bottom: 1px solid var(--grid);
    }
    thead th {
      color: var(--ink-2);
      font-size: 12px;
      font-weight: 500;
    }
    tbody th {
      font-weight: 400;
    }
    tbody tr {
      cursor: pointer;
    }
    tbody tr:last-child th,
    tbody tr:last-child td {
      border-bottom: 0;
    }
    tbody tr:hover,
    tbody tr.selected {
      background: var(--wash);
    }
    .num {
      text-align: right;
    }
    .stock {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 0;
      background: none;
      border: 0;
      cursor: pointer;
    }
    .stock:focus-visible {
      outline: 2px solid var(--series-1);
      outline-offset: 4px;
      border-radius: 4px;
    }
    .ticker {
      min-width: 44px;
      font-weight: 600;
      text-align: left;
    }
    .name {
      color: var(--ink-2);
    }
  `,
})
export class Watchlist {
  readonly rows = input.required<readonly StockRow[]>();
  /** Ticker of the selected stock. */
  readonly selected = input('');
  /** Short name of the range the change column covers, e.g. "3M". */
  readonly period = input('');
  readonly pick = output<string>();

  protected readonly formatPrice = formatPrice;
  protected readonly formatCompact = formatCompact;
}
