import { format, addDays, startOfWeek } from 'date-fns';

/**
 * Parses free text (e.g. WhatsApp message / SMS) into structured shift objects.
 * Supports complex WhatsApp shift export formats such as:
 * - "שלישי (04/08): 07:07 – 17:01 (9:54 שעות)"
 * - "רביעי (05/08): 07:16 – 16:17 (9:01 שעות)"
 * - "24/08 08:00-16:00"
 * - "ראשון 8-16"
 */
export function parseTextSchedule(rawText) {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText.split(/[\n;]+/).map(l => l.trim()).filter(Boolean);
  const now = new Date();
  const currentYear = now.getFullYear();

  const parsedShifts = [];

  const DAY_NAME_MAP = {
    'ראשון': 0, 'א': 0,
    'שני': 1, 'ב': 1,
    'שלישי': 2, 'ג': 2,
    'רביעי': 3, 'ד': 3,
    'חמישי': 4, 'ה': 4,
    'שישי': 5, 'ו': 5,
    'שבת': 6, 'ש': 6
  };

  for (const line of lines) {
    // Ignore summary lines like "סה"כ שעות: 82:08" or "סה״כ"
    if (/סה"כ|סה״כ|סיכום|סהכ/i.test(line)) {
      continue;
    }

    let shiftDate = null;
    let lineWithoutDate = line;

    // 1. Check for explicit date: DD/MM/YYYY, DD/MM, DD.MM.YYYY, DD.MM (even inside parentheses like (04/08))
    const dateMatch = line.match(/(\d{1,2})[\/\.](\d{1,2})(?:[\/\.](\d{2,4}))?/);
    if (dateMatch) {
      const day = parseInt(dateMatch[1]);
      const month = parseInt(dateMatch[2]) - 1; // 0-indexed
      let year = dateMatch[3] ? parseInt(dateMatch[3]) : currentYear;
      if (year < 100) year += 2000;

      shiftDate = new Date(year, month, day);

      // Remove the matched date string from the line so time parser doesn't get confused by the date digits
      lineWithoutDate = line.replace(dateMatch[0], '');
    } else {
      // 2. Check for Hebrew Day name (e.g. "יום שלישי" or "שלישי")
      for (const [dayName, dayIndex] of Object.entries(DAY_NAME_MAP)) {
        const regex = new RegExp(`(?:יום\\s+)?\\b${dayName}\\b`, 'i');
        if (regex.test(line)) {
          const sun = startOfWeek(now, { weekStartsOn: 0 });
          shiftDate = addDays(sun, dayIndex);
          break;
        }
      }
    }

    if (!shiftDate) {
      shiftDate = new Date(now);
    }

    // 3. Match time ranges from lineWithoutDate
    // Supports 07:07 – 17:01, 07:07-17:01, 8-16, 08:00 עד 16:00, etc.
    // Handles Unicode en-dash (\u2013), em-dash (\u2014), hyphen (-), and 'עד'
    const timeMatch = lineWithoutDate.match(/(\d{1,2})(?::(\d{2}))?\s*[\-–—\u2013\u2014עד\s]\s*(\d{1,2})(?::(\d{2}))/);
    
    // Alternative match for simple "8-16" or "08-16"
    const simpleTimeMatch = timeMatch || lineWithoutDate.match(/(\d{1,2})(?::(\d{2}))?\s*[\-–—\u2013\u2014עד]\s*(\d{1,2})(?::(\d{2}))?/);

    if (simpleTimeMatch) {
      let startH = parseInt(simpleTimeMatch[1]);
      let startM = simpleTimeMatch[2] ? parseInt(simpleTimeMatch[2]) : 0;
      let endH = parseInt(simpleTimeMatch[3]);
      let endM = simpleTimeMatch[4] ? parseInt(simpleTimeMatch[4]) : 0;

      const startDate = new Date(shiftDate);
      startDate.setHours(startH, startM, 0, 0);

      let endDate = new Date(shiftDate);
      endDate.setHours(endH, endM, 0, 0);

      // Night shift handling: if end time is before or equal start time, it rolls over to next day
      if (endDate <= startDate) {
        endDate = addDays(endDate, 1);
      }

      parsedShifts.push({
        rawLine: line,
        dateFormatted: format(startDate, 'dd/MM/yyyy'),
        startFormatted: format(startDate, 'HH:mm'),
        endFormatted: format(endDate, 'HH:mm'),
        startISO: startDate.toISOString(),
        endISO: endDate.toISOString(),
        totalHours: ((endDate.getTime() - startDate.getTime()) / 3600000).toFixed(2)
      });
    }
  }

  return parsedShifts;
}
