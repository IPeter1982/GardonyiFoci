const MONTHS = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
const WEEKDAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];

/** "2026-11-26" → local Date at noon (avoids time zone edge cases). */
export const parseDate = (iso: string) => new Date(iso + 'T12:00:00');

export const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "nov. 26., csütörtök" */
export const longDate = (iso: string) => {
  const d = parseDate(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}., ${WEEKDAYS[d.getDay()]}`;
};

/** "nov. 26." */
export const shortDate = (iso: string) => {
  const d = parseDate(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}.`;
};

/** "11.26" for narrow table headers. */
export const tinyDate = (iso: string) => iso.slice(5).replace('-', '.');

export const dayOf = (iso: string) => String(parseDate(iso).getDate());
export const monthOf = (iso: string) => MONTHS[parseDate(iso).getMonth()];
export const weekdayOf = (iso: string) => {
  const w = WEEKDAYS[parseDate(iso).getDay()];
  return w.charAt(0).toUpperCase() + w.slice(1);
};

/** "19:00:00" → "19:00" */
export const hm = (t: string) => t.slice(0, 5);
export const timeRange = (start: string, end: string) => `${hm(start)}–${hm(end)}`;

/** 12500 → "12 500 Ft", negatives with a real minus sign. */
export const money = (n: number) => {
  const s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (n < 0 ? '−' : '') + s + ' Ft';
};

/** +1 500 Ft / −2 000 Ft / 0 Ft */
export const signed = (n: number) => (n === 0 ? '0 Ft' : (n > 0 ? '+' : '−') + money(Math.abs(n)));

export const pct = (part: number, whole: number) => (whole ? Math.min(100, Math.round((part / whole) * 100)) : 0);

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();

/** Parses a typed amount ("1 500", "1500 Ft") into a number, or null when empty. */
export const parseAmount = (text: string) => {
  const digits = text.replace(/\D/g, '');
  return digits === '' ? null : parseInt(digits, 10);
};
