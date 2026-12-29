export const MAX_WEEK = 30;

export type WeekKind = 'study' | 'exam' | 'none';

export const ALL_WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7];

/** 规整“显示星期”设置：只保留 1..7 的整数并去重排序；空/无效时回退到全部七天。 */
export function normalizeVisibleDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [...ALL_WEEK_DAYS];
  const days = [
    ...new Set(
      value.filter(
        (day): day is number =>
          typeof day === 'number' &&
          Number.isInteger(day) &&
          day >= 1 &&
          day <= 7,
      ),
    ),
  ].sort((a, b) => a - b);
  return days.length ? days : [...ALL_WEEK_DAYS];
}

/** 学期总周数：默认 30，限制在 1–30（课程周次和分享码仍以 30 为绝对上限）。 */
export function clampSemesterWeeks(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return MAX_WEEK;
  return Math.min(MAX_WEEK, Math.max(1, Math.trunc(value)));
}

/** 校验设置里存的周次列表是否都在 1..totalWeeks 内。 */
export function isValidWeekList(value: unknown, totalWeeks: number): value is number[] {
  const total = clampSemesterWeeks(totalWeeks);
  return (
    Array.isArray(value) &&
    value.every(
      (week) =>
        typeof week === 'number' &&
        Number.isInteger(week) &&
        week >= 1 &&
        week <= total,
    )
  );
}

export function normalizeWeekList(weeks: number[], totalWeeks: number): number[] {
  const total = clampSemesterWeeks(totalWeeks);
  return [
    ...new Set(
      weeks.filter(
        (week) => Number.isInteger(week) && week >= 1 && week <= total,
      ),
    ),
  ].sort((a, b) => a - b);
}

/**
 * 解析每周类型：
 * - examWeeks 优先；
 * - studyWeeks 未设置时，除考试周外的 1..总周数 都是学习周；
 * - studyWeeks 显式设置时只认其中的周次；
 * - 其余周次为 none（未安排）。
 * 返回数组下标为周次，0 位占位。
 */
export function resolveWeekKinds(
  totalWeeks: number,
  studyWeeks?: number[],
  examWeeks?: number[],
): WeekKind[] {
  const total = clampSemesterWeeks(totalWeeks);
  const exam = new Set(
    (examWeeks ?? []).filter((week) => week >= 1 && week <= total),
  );
  const study = new Set<number>();
  if (studyWeeks === undefined) {
    for (let week = 1; week <= total; week += 1) {
      if (!exam.has(week)) study.add(week);
    }
  } else {
    for (const week of studyWeeks) {
      if (week >= 1 && week <= total && !exam.has(week)) study.add(week);
    }
  }
  const kinds: WeekKind[] = ['none'];
  for (let week = 1; week <= total; week += 1) {
    kinds.push(exam.has(week) ? 'exam' : study.has(week) ? 'study' : 'none');
  }
  return kinds;
}

export function weekKindLabel(kind: WeekKind): string {
  if (kind === 'exam') return '考试周';
  if (kind === 'study') return '学习周';
  return '未安排';
}

export function clampWeek(week: number, maxWeek = MAX_WEEK): number {
  if (!Number.isFinite(week)) return 1;
  return Math.min(clampSemesterWeeks(maxWeek), Math.max(1, Math.trunc(week)));
}

/** 把“1-18”“1-17单”“2-18双”“1-8,10-16”之类文本解析成周次数组；空文本表示每周 */
export function parseWeeks(text: string): number[] | undefined {
  const raw = text.trim();
  if (!raw || raw === '每周' || raw === '全周') return undefined;

  const normalized = raw
    .replace(/[，、;；]/g, ',')
    .replace(/[~～–—－]/g, '-')
    .replace(/[（()）\s]/g, '')
    .replace(/周/g, '');

  const weeks = new Set<number>();
  for (const token of normalized.split(',')) {
    if (!token) continue;
    const match = /^(\d+)(?:-(\d+))?(单|双)?$/.exec(token);
    if (!match) {
      throw new Error('周次格式不正确，例如：1-18、1-17单 或 2-18双');
    }
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    const parity = match[3];
    if (start < 1 || end > MAX_WEEK || start > end) {
      throw new Error(`周次需要在 1-${MAX_WEEK} 之间`);
    }
    for (let week = start; week <= end; week += 1) {
      if (parity === '单' && week % 2 === 0) continue;
      if (parity === '双' && week % 2 === 1) continue;
      weeks.add(week);
    }
  }
  if (!weeks.size) {
    throw new Error('周次内容无效');
  }
  return [...weeks].sort((a, b) => a - b);
}

/** 把周次数组压缩成可读文本；为空时返回空字符串（表示每周） */
export function formatWeeks(weeks?: number[]): string {
  if (!weeks || !weeks.length) return '';
  const sorted = [...new Set(weeks)].sort((a, b) => a - b);
  if (sorted.length === 1) return String(sorted[0]);

  const contiguous = sorted.every((week, i) => i === 0 || week === sorted[i - 1] + 1);
  if (contiguous) return `${sorted[0]}-${sorted[sorted.length - 1]}`;

  const sameParity = sorted.every((week, i) => i === 0 || week - sorted[i - 1] === 2);
  if (sameParity) {
    const odd = sorted[0] % 2 === 1;
    return `${sorted[0]}-${sorted[sorted.length - 1]}${odd ? '单' : '双'}`;
  }

  // 兜底：尽可能把连续周合并成区间
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j += 1;
    parts.push(j > i ? `${sorted[i]}-${sorted[j]}` : String(sorted[i]));
    i = j + 1;
  }
  return parts.join(',');
}

/** 按周次规则判断某门课在第几周是否上课；未设置周次表示每周都上 */
export function isActiveInWeek(weeks: number[] | undefined, week: number): boolean {
  return !weeks || weeks.length === 0 || weeks.includes(week);
}

export type WeekParity = 'all' | 'odd' | 'even' | 'mixed';

/**
 * 判断课程周次的单双周属性：
 * - 未设置/空数组：每周都上 → all
 * - 全部奇数周 → odd（单周）
 * - 全部偶数周 → even（双周）
 * - 同时包含奇偶周 → mixed（例如 1-16 周，不贴单双周贴纸）
 */
export function getWeekParity(weeks?: number[]): WeekParity {
  if (!weeks || !weeks.length) return 'all';
  let hasOdd = false;
  let hasEven = false;
  for (const week of new Set(weeks)) {
    if (week % 2 === 1) hasOdd = true;
    else hasEven = true;
    if (hasOdd && hasEven) return 'mixed';
  }
  return hasOdd ? 'odd' : 'even';
}

/** 单双周贴纸文字；每周都上或单双混合时返回空字符串（不显示贴纸） */
export function weekStickerLabel(weeks?: number[]): '单周' | '双周' | '' {
  const parity = getWeekParity(weeks);
  if (parity === 'odd') return '单周';
  if (parity === 'even') return '双周';
  return '';
}

/** 两门课的周次是否有重叠；未设置周次按“每周”处理 */
export function weeksOverlap(a?: number[], b?: number[]): boolean {
  if (!a || !a.length || !b || !b.length) return true;
  const set = new Set(a);
  return b.some((week) => set.has(week));
}
