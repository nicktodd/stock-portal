import { ChartBar } from './charts/chart-utils';
import { formatDay, formatFullDate } from './format';
import { PricePoint, Stock } from './market-data';

/** The time ranges offered by the range filter, in trading days. */
export const RANGES = [
  { key: '1W', days: 5, label: '1 week' },
  { key: '1M', days: 21, label: '1 month' },
  { key: '3M', days: 63, label: '3 months' },
  { key: '6M', days: 126, label: '6 months' },
  { key: '1Y', days: 252, label: '1 year' },
] as const;

export type RangeKey = (typeof RANGES)[number]['key'];

/** One stock as the dashboard shows it for the chosen range. */
export interface StockRow {
  readonly ticker: string;
  readonly name: string;
  readonly sector: string;
  readonly color: string;
  readonly price: number;
  /** Change since yesterday's close, in dollars. */
  readonly dayChange: number;
  /** Change since yesterday's close, as a ratio (0.01 = +1%). */
  readonly dayChangeRatio: number;
  /** Change across the chosen range, as a ratio. */
  readonly rangeChangeRatio: number;
  /** Shares traded today. */
  readonly volume: number;
  /** The range's history. The first point is the close the range is measured from. */
  readonly slice: readonly PricePoint[];
}

export function toStockRow(stock: Stock, days: number): StockRow {
  const history = stock.history;
  const slice = history.slice(-(days + 1));
  const today = history[history.length - 1];
  const yesterday = history[history.length - 2];
  return {
    ticker: stock.ticker,
    name: stock.name,
    sector: stock.sector,
    color: stock.color,
    price: today.close,
    dayChange: today.close - yesterday.close,
    dayChangeRatio: today.close / yesterday.close - 1,
    rangeChangeRatio: today.close / slice[0].close - 1,
    volume: today.volume,
    slice,
  };
}

/** Above this many days, daily volume bars get too thin to read, so they are grouped by week. */
const MAX_DAILY_BARS = 45;
const DAYS_PER_WEEK = 5;

/**
 * Volume bars for a run of trading days: one bar a day for short ranges,
 * five-day totals for longer ones (a partial leading week is left out).
 */
export function volumeBars(points: readonly PricePoint[]): { weekly: boolean; bars: ChartBar[] } {
  if (points.length <= MAX_DAILY_BARS) {
    return {
      weekly: false,
      bars: points.map((point) => ({
        label: formatDay(point.date),
        detail: formatFullDate(point.date),
        value: point.volume,
      })),
    };
  }
  const bars: ChartBar[] = [];
  for (let end = points.length; end - DAYS_PER_WEEK >= 0; end -= DAYS_PER_WEEK) {
    const week = points.slice(end - DAYS_PER_WEEK, end);
    const lastDay = week[week.length - 1].date;
    bars.unshift({
      label: formatDay(lastDay),
      detail: `5 trading days to ${formatFullDate(lastDay)}`,
      value: week.reduce((total, point) => total + point.volume, 0),
    });
  }
  return { weekly: true, bars };
}
