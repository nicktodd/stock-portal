/** Shared number and date formatting, so every tile, chart and table agrees. */

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const signedCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  signDisplay: 'exceptZero',
});
const wholeDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const axisPercent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit' });
const fullDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** $228.14 */
export const formatPrice = (value: number) => currency.format(value);
/** +$1.02 / -$0.48 */
export const formatSignedPrice = (value: number) => signedCurrency.format(value);
/** Axis label for a price: $230, or $227.50 when the tick is not a whole dollar. */
export const formatAxisPrice = (value: number) =>
  Number.isInteger(value) ? wholeDollars.format(value) : currency.format(value);
/** A ratio as a signed percentage: 0.0124 becomes +1.24% */
export const formatPercent = (ratio: number) => percent.format(ratio);
/** Axis label for a ratio: +5%, -2.5% */
export const formatAxisPercent = (ratio: number) => axisPercent.format(ratio);
/** 52.3M */
export const formatCompact = (value: number) => compact.format(value);
/** 12 Nov */
export const formatDay = (date: Date) => dayMonth.format(date);
/** Nov 26 */
export const formatMonth = (date: Date) => monthYear.format(date);
/** 12 Nov 2026 */
export const formatFullDate = (date: Date) => fullDate.format(date);
/** 14:05:09 */
export const formatClock = (date: Date) => clock.format(date);
