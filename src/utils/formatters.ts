export function formatINR(amount: number, decimals = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatNumberIN(amount: number, decimals = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatDateIN(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function getMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}

export function getShortMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

export function maskAadhaar(aadhaar: string): string {
  const clean = aadhaar.replace(/\D/g, '');
  if (clean.length !== 12) return aadhaar || '—';
  return `XXXX XXXX ${clean.slice(8)}`;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ' ' + ONES[o] : ''}`;
}

function threeDigitWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h === 0) return twoDigitWords(rem);
  return `${ONES[h]} Hundred${rem ? ' ' + twoDigitWords(rem) : ''}`;
}

export function numberToIndianWords(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  if (rounded === 0) return 'Rupees Zero Only';

  let n = rounded;
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const rest = n;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${twoDigitWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (rest > 0) parts.push(threeDigitWords(rest));

  const prefix = amount < 0 ? 'Minus ' : '';
  return `${prefix}Rupees ${parts.join(' ')} Only`;
}

export function validateAadhaar(val: string): boolean {
  return /^\d{12}$/.test(val.replace(/\s+/g, ''));
}

export function validatePAN(val: string): boolean {
  return /^[A-Z]{5}\d{4}[A-Z]$/.test(val.trim().toUpperCase());
}

export function validateUAN(val: string): boolean {
  if (!val.trim()) return true;
  return /^\d{12}$/.test(val.replace(/\s+/g, ''));
}

export function validateIFSC(val: string): boolean {
  if (!val.trim()) return true;
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(val.trim().toUpperCase());
}

export function generateMonthList(): string[] {
  return [
    '2026-12',
    '2026-11',
    '2026-10',
    '2026-09',
    '2026-08',
    '2026-07',
    '2026-06',
    '2026-05',
    '2026-04',
    '2026-03',
    '2026-02',
    '2026-01',
    '2025-12',
    '2025-11',
    '2025-10',
  ];
}

export function getDocumentChecklistLabel(key: string): string {
  const labels: Record<string, string> = {
    aadhaar: 'Aadhaar Card',
    pan: 'PAN Card',
    bankProof: 'Bank Passbook / Cancelled Cheque',
    photo: 'Passport Size Photographs (3)',
    qualification: 'Education / Skill Certificate',
    policeVerification: 'Police Verification Certificate',
    medicalFitness: 'Medical Fitness Certificate',
    signedForm11: 'Signed EPF Form 11 & ESIC Form 1',
  };
  return labels[key] || key;
}

export function buildDefaultDailyMarks(
  monthKey: string,
  paidDays: number
): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  const total = getDaysInMonth(monthKey);
  const marks: string[] = [];
  let sundays = 0;
  for (let d = 1; d <= total; d++) {
    const dt = new Date(y, m - 1, d);
    if (dt.getDay() === 0) {
      marks.push('WO');
      sundays++;
    } else {
      marks.push('P');
    }
  }
  const targetWorking = Math.max(0, Math.round(paidDays - sundays));
  let presentCount = total - sundays;
  for (let i = total - 1; i >= 0 && presentCount > targetWorking; i--) {
    if (marks[i] === 'P') {
      marks[i] = 'A';
      presentCount--;
    }
  }
  return marks;
}
