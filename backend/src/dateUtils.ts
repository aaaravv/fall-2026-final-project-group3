const easternDateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
});

/** Return YYYY-MM-DD in Eastern Time (America/New_York). */
export function getEasternDateKey(date: Date = new Date()): string {
    return easternDateFormatter.format(date);
}
