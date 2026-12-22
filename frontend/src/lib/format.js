// Helper format angka & harga untuk pasar Indonesia.

// Ambil nilai harga (angka rupiah) dari item listing, apa pun bentuk datanya.
export function priceValueOf(item) {
  if (!item) return 0;
  const raw = item.priceValue ?? item.price_value;
  if (typeof raw === "number" && raw > 0) return raw;
  const digits = String(item.price || "").replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

// 550000000 -> "Rp 550 Jt", 1250000000 -> "Rp 1,25 M"
export function formatRupiahShort(value) {
  if (!value) return "Hubungi Huniaja";
  if (value >= 1e9) {
    return `Rp ${(value / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  }
  if (value >= 1e6) {
    return `Rp ${(value / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} Jt`;
  }
  return `Rp ${value.toLocaleString("id-ID")}`;
}

// 3708000 -> "Rp 3.708.000"
export function formatRupiah(value) {
  return `Rp ${Math.round(value || 0).toLocaleString("id-ID")}`;
}

// Cicilan bulanan (anuitas). rate = bunga per tahun dalam persen.
export function monthlyInstallment(price, { dpPercent = 20, years = 15, rate = 7.5 } = {}) {
  const loan = price * (1 - dpPercent / 100);
  if (loan <= 0) return 0;
  const r = rate / 100 / 12;
  const n = years * 12;
  if (r === 0) return loan / n;
  return (loan * r) / (1 - Math.pow(1 + r, -n));
}
