import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** One trading day for one stock. */
export interface PricePoint {
  readonly date: Date;
  readonly close: number;
  readonly volume: number;
}

export interface Stock {
  readonly ticker: string;
  readonly name: string;
  readonly sector: string;
  /** CSS colour for this stock. The colour follows the stock everywhere it is drawn. */
  readonly color: string;
  /** Daily history, oldest first. The last entry is today and moves with each tick. */
  readonly history: readonly PricePoint[];
}

interface StockSeed {
  readonly ticker: string;
  readonly name: string;
  readonly sector: string;
  readonly startPrice: number;
  /** Average daily return, e.g. 0.0005 = +0.05% a day. */
  readonly drift: number;
  /** Daily volatility (standard deviation of the daily return). */
  readonly volatility: number;
  readonly averageVolume: number;
}

/**
 * The watchlist. Tickers are real so the demo feels familiar, but every price
 * and volume below is randomly generated - nothing here is real market data.
 */
const SEEDS: readonly StockSeed[] = [
  {
    ticker: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Technology',
    startPrice: 190,
    drift: 0.0007,
    volatility: 0.015,
    averageVolume: 55e6,
  },
  {
    ticker: 'MSFT',
    name: 'Microsoft Corp.',
    sector: 'Technology',
    startPrice: 410,
    drift: 0.0005,
    volatility: 0.013,
    averageVolume: 22e6,
  },
  {
    ticker: 'NVDA',
    name: 'NVIDIA Corp.',
    sector: 'Semiconductors',
    startPrice: 110,
    drift: 0.0012,
    volatility: 0.028,
    averageVolume: 210e6,
  },
  {
    ticker: 'AMZN',
    name: 'Amazon.com Inc.',
    sector: 'Consumer',
    startPrice: 185,
    drift: 0.0006,
    volatility: 0.018,
    averageVolume: 40e6,
  },
  {
    ticker: 'JPM',
    name: 'JPMorgan Chase & Co.',
    sector: 'Financials',
    startPrice: 215,
    drift: 0.0004,
    volatility: 0.012,
    averageVolume: 9e6,
  },
  {
    ticker: 'XOM',
    name: 'Exxon Mobil Corp.',
    sector: 'Energy',
    startPrice: 118,
    drift: 0.0001,
    volatility: 0.014,
    averageVolume: 16e6,
  },
];

/** Trading days of history to generate (a little over one year). */
const HISTORY_DAYS = 260;
/** How often the simulated "live" price moves, in milliseconds. */
const TICK_MS = 2000;
/** Largest move a single tick can make, as a fraction of the price. */
const MAX_TICK_MOVE = 0.0015;

/** Small seeded random number generator, so the history is the same on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Normally distributed random number (Box-Muller). */
function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-9);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** The most recent `count` weekdays up to and including `end`, oldest first. */
function recentTradingDays(end: Date, count: number): Date[] {
  const days: Date[] = [];
  const cursor = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (days.length < count) {
    const weekday = cursor.getDay();
    if (weekday !== 0 && weekday !== 6) {
      days.unshift(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return days;
}

const roundToCents = (value: number) => Math.round(value * 100) / 100;

export function buildStocks(today: Date): Stock[] {
  const days = recentTradingDays(today, HISTORY_DAYS);
  return SEEDS.map((seed, index) => {
    const random = mulberry32(1000 + index * 7919);
    let price = seed.startPrice;
    const history = days.map((date): PricePoint => {
      const dailyReturn = seed.drift + seed.volatility * gaussian(random);
      price = Math.max(1, price * (1 + dailyReturn));
      // Busier days when the price moves more.
      const activity = 0.7 + random() * 0.6 + Math.abs(dailyReturn) * 12;
      return {
        date,
        close: roundToCents(price),
        volume: Math.round(seed.averageVolume * activity),
      };
    });
    return {
      ticker: seed.ticker,
      name: seed.name,
      sector: seed.sector,
      color: `var(--series-${index + 1})`,
      history,
    };
  });
}

/** Simulated market data: a year of generated history plus a live ticking price. */
@Injectable({ providedIn: 'root' })
export class MarketData {
  private readonly stocksState = signal<Stock[]>(buildStocks(new Date()));
  private readonly lastUpdatedState = signal(new Date());

  readonly stocks = this.stocksState.asReadonly();
  readonly lastUpdated = this.lastUpdatedState.asReadonly();

  constructor() {
    const timer = setInterval(() => this.tick(), TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Nudges today's price and volume for every stock. */
  tick(): void {
    this.stocksState.update((stocks) =>
      stocks.map((stock) => {
        const today = stock.history[stock.history.length - 1];
        const move = (Math.random() * 2 - 1) * MAX_TICK_MOVE;
        const next: PricePoint = {
          date: today.date,
          close: roundToCents(today.close * (1 + move)),
          volume: today.volume + Math.round(today.volume * Math.random() * 0.002),
        };
        return { ...stock, history: [...stock.history.slice(0, -1), next] };
      }),
    );
    this.lastUpdatedState.set(new Date());
  }
}
