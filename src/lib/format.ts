const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});

export function formatIdr(value: number): string {
  if (!Number.isFinite(value)) return "Rp0";
  return idrFormatter.format(Math.round(value)).replace(/\s+/g, "");
}

export function formatSignedIdr(value: number): string {
  if (value === 0) return "Rp0";
  return value > 0 ? `+${formatIdr(value)}` : `-${formatIdr(Math.abs(value))}`;
}

export function formatPct(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "0%";
  const formatted = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
  return `${formatted}%`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return numberFormatter.format(value);
}

export function formatUnitPrice(value: number, baseUnit: string): string {
  const formatted = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: value < 10 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
  return `Rp${formatted}/${baseUnit}`;
}
