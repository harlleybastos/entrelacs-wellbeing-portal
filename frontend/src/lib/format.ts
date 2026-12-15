export function formatScore(score: number): string {
  return new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(score);
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function scoreTone(score: number): 'low' | 'mid' | 'high' {
  if (score < 40) return 'low';
  if (score < 70) return 'mid';
  return 'high';
}
