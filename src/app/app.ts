import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  VERSION,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { BarChart } from './charts/bar-chart';
import { ChartSeries } from './charts/chart-utils';
import { LineChart } from './charts/line-chart';
import { Delta } from './delta';
import {
  formatAxisPercent,
  formatAxisPrice,
  formatClock,
  formatCompact,
  formatFullDate,
  formatPercent,
  formatPrice,
  formatSignedPrice,
} from './format';
import { MarketData } from './market-data';
import { StockTile } from './stock-tile';
import { RANGES, RangeKey, toStockRow, volumeBars } from './stock-view';
import { Watchlist } from './watchlist';

/** The dashboard: a range filter and a selected stock drive every tile, chart and table below. */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LineChart, BarChart, StockTile, Watchlist, Delta],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly market = inject(MarketData);
  private readonly document = inject(DOCUMENT);
  private readonly colorScheme = this.document.defaultView?.matchMedia?.(
    '(prefers-color-scheme: dark)',
  );
  private readonly systemDark = signal(this.colorScheme?.matches ?? false);
  private readonly theme = signal<'light' | 'dark' | null>(this.readTheme());

  protected readonly ranges = RANGES;
  protected readonly rangeKey = signal<RangeKey>('3M');
  protected readonly selectedTicker = signal('AAPL');
  protected readonly angularVersion = VERSION.full;
  protected readonly isDark = computed(
    () => (this.theme() ?? (this.systemDark() ? 'dark' : 'light')) === 'dark',
  );

  constructor() {
    const savedTheme = this.theme();
    if (savedTheme) {
      this.document.documentElement.setAttribute('data-theme', savedTheme);
    }

    const onSchemeChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);
    this.colorScheme?.addEventListener('change', onSchemeChange);
    inject(DestroyRef).onDestroy(() =>
      this.colorScheme?.removeEventListener('change', onSchemeChange),
    );
  }

  protected readonly switchTheme = () => {
    const theme = this.isDark() ? 'light' : 'dark';
    this.theme.set(theme);
    this.document.documentElement.setAttribute('data-theme', theme);
    try {
      this.document.defaultView?.localStorage.setItem('theme', theme);
    } catch {
      // The switch still works for this page when storage is unavailable.
    }
  };

  /** The saved choice, if any. `src/index.html` reads the same key to set the theme before the app starts. */
  private readTheme(): 'light' | 'dark' | null {
    try {
      const saved = this.document.defaultView?.localStorage.getItem('theme');
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null;
    }
  }

  protected readonly range = computed(
    () => RANGES.find((range) => range.key === this.rangeKey()) ?? RANGES[2],
  );

  /** Every stock, summarised for the chosen range. */
  protected readonly rows = computed(() =>
    this.market.stocks().map((stock) => toStockRow(stock, this.range().days)),
  );

  protected readonly selected = computed(
    () => this.rows().find((row) => row.ticker === this.selectedTicker()) ?? this.rows()[0],
  );

  protected readonly updatedAt = computed(() => formatClock(this.market.lastUpdated()));

  /** The dates along the x axis of both line charts. */
  protected readonly dates = computed(() => this.selected().slice.map((point) => point.date));
  protected readonly rangeStart = computed(() => formatFullDate(this.dates()[0]));

  protected readonly priceSeries = computed<ChartSeries[]>(() => {
    const stock = this.selected();
    return [
      { name: stock.ticker, color: stock.color, values: stock.slice.map((point) => point.close) },
    ];
  });

  /** Each stock's change since the start of the range, so different prices share one axis. */
  protected readonly performanceSeries = computed<ChartSeries[]>(() =>
    this.rows().map((row) => {
      const start = row.slice[0].close;
      return {
        name: row.ticker,
        color: row.color,
        values: row.slice.map((point) => point.close / start - 1),
      };
    }),
  );

  protected readonly volume = computed(() => volumeBars(this.selected().slice.slice(1)));

  protected readonly formatPrice = formatPrice;
  protected readonly formatSignedPrice = formatSignedPrice;
  protected readonly formatAxisPrice = formatAxisPrice;
  protected readonly formatPercent = formatPercent;
  protected readonly formatAxisPercent = formatAxisPercent;
  protected readonly formatCompact = formatCompact;
}
