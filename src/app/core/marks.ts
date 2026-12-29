import type { Mark, Score, SchoolClass, Test } from './school.api';

/** The mean of a student's results, each as a share of what it was out of. Null when there are none. */
export const averageOf = (results: readonly { points: number; outOf: number }[]) =>
  results.length ? results.reduce((sum, { points, outOf }) => sum + points / outOf, 0) / results.length : null;

export const averages = (tests: readonly Test[], scores: readonly Score[]) => {
  const outOf = new Map(tests.map((test) => [test.id, test.outOf]));
  const results = scores.flatMap(({ test, student, points }) => {
    const most = outOf.get(test);
    return most ? [{ test, student, points, outOf: most }] : [];
  });
  const by = (key: 'test' | 'student') =>
    new Map([...Map.groupBy(results, (result) => result[key])].map(([id, some]) => [id, averageOf(some)]));
  return { ofStudents: by('student'), ofTests: by('test') };
};

/** How much of the time someone was there. Late is there. */
export const presence = (days: readonly { mark: Mark }[]) =>
  days.length ? days.filter(({ mark }) => mark !== 'away').length / days.length : null;

/** What was typed as a mark: a number in the range, nothing, or a mistake. */
export const toPoints = (text: string, outOf: number): { points: number | null } | null => {
  const typed = text.trim().replace(',', '.');
  if (!typed) return { points: null };
  const points = Number(typed);
  return Number.isFinite(points) && points >= 0 && points <= outOf ? { points: Math.round(points * 100) / 100 } : null;
};

/** The names in a pasted list, one on each line, without the numbers in front. */
export const toNames = (text: string) =>
  [
    ...new Set(
      text.split(/\n|,|،/).map((line) =>
        line
          .replace(/^\s*\d+[.)\-\s]*/, '')
          .trim()
          .slice(0, 60),
      ),
    ),
  ].filter(Boolean);

/** Today here, as the database writes a day. */
export const toDay = (date = new Date()) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
export const addDays = (day: string, days: number) => {
  const date = new Date(`${day}T12:00`);
  date.setDate(date.getDate() + days);
  return toDay(date);
};
/** Monday is 1. */
export const weekdayOf = (date: Date) => date.getDay() || 7;

export const lessonsOn = (classes: readonly SchoolClass[], weekday: number) =>
  classes
    .flatMap((each) =>
      each.lessons.filter((lesson) => lesson.weekday === weekday).map((lesson) => ({ ...lesson, class: each })),
    )
    .sort((a, b) => a.starts.localeCompare(b.starts));
