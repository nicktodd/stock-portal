import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { niceTicks } from './charts/chart-utils';
import { buildStocks } from './market-data';
import { toStockRow, volumeBars } from './stock-view';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the title and a tile for each stock', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h1')?.textContent).toContain('Stock Portal');
    expect(page.querySelectorAll('app-stock-tile').length).toBe(6);
  });

  it('should chart the stock that is clicked', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const tiles = page.querySelectorAll<HTMLButtonElement>('app-stock-tile button');
    tiles[2].click();
    await fixture.whenStable();
    expect(page.querySelector('.hero .card-title')?.textContent).toContain('NVIDIA');
    expect(tiles[2].getAttribute('aria-pressed')).toBe('true');
  });
});

describe('market data', () => {
  const stocks = buildStocks(new Date(2026, 10, 30));

  it('generates the same weekday-only history on every load', () => {
    const again = buildStocks(new Date(2026, 10, 30));
    expect(stocks.map((stock) => stock.history.at(-1)?.close)).toEqual(
      again.map((stock) => stock.history.at(-1)?.close),
    );
    for (const point of stocks[0].history) {
      expect([0, 6]).not.toContain(point.date.getDay());
    }
  });

  it('measures the range change from the close before the range starts', () => {
    const row = toStockRow(stocks[0], 5);
    expect(row.slice.length).toBe(6);
    expect(row.rangeChangeRatio).toBeCloseTo(row.price / row.slice[0].close - 1);
  });

  it('shows daily volume for short ranges and five-day totals for long ones', () => {
    const history = stocks[0].history;
    const month = volumeBars(history.slice(-21));
    expect(month.weekly).toBe(false);
    expect(month.bars.length).toBe(21);

    const quarter = volumeBars(history.slice(-63));
    expect(quarter.weekly).toBe(true);
    expect(quarter.bars.length).toBe(12);
    const lastWeek = history.slice(-5).reduce((total, point) => total + point.volume, 0);
    expect(quarter.bars.at(-1)?.value).toBe(lastWeek);
  });
});

describe('niceTicks', () => {
  it('returns round ticks that cover the data', () => {
    expect(niceTicks(3, 97)).toEqual([0, 20, 40, 60, 80, 100]);
    const ticks = niceTicks(-0.031, 0.118);
    expect(ticks[0]).toBeLessThanOrEqual(-0.031);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(0.118);
    expect(ticks).toContain(0);
  });
});
