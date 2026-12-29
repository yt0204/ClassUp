import { parseISODate } from './semester';

export type ExamKind = 'exam' | 'quiz';
export type ExamStatus = 'upcoming' | 'ongoing' | 'done';

/** 一场考试或小考；日期时间按设备本地时区解释。 */
export interface ExamEvent {
  id: string;
  /** 科目 / 名称 */
  name: string;
  kind: ExamKind;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  start: string;
  /** HH:mm；可选 */
  end?: string;
  location?: string;
  note?: string;
}

export const EXAM_KIND_LABEL: Record<ExamKind, string> = {
  exam: '考试',
  quiz: '小考',
};

const STORAGE_KEY = 'classup.exams.v1';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const MAX_NAME_LENGTH = 80;
const MAX_LOCATION_LENGTH = 80;
const MAX_NOTE_LENGTH = 200;
const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function isValidExamDate(value: string): boolean {
  return DATE_RE.test(value) && parseISODate(value) !== null;
}

export function isValidExamTime(value: string): boolean {
  return TIME_RE.test(value);
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

/** 校验并归一化一条记录；无效时返回 null。 */
export function normalizeExam(value: unknown): ExamEvent | null {
  if (typeof value !== 'object' || value === null) return null;
  const source = value as Record<string, unknown>;
  const id = typeof source.id === 'string' ? source.id.trim() : '';
  const name = cleanText(source.name, MAX_NAME_LENGTH);
  const kind = source.kind === 'exam' || source.kind === 'quiz' ? source.kind : null;
  if (!id || !name || !kind) return null;
  const date = typeof source.date === 'string' ? source.date.trim() : '';
  const start = typeof source.start === 'string' ? source.start.trim() : '';
  if (!isValidExamDate(date) || !isValidExamTime(start)) return null;
  let end: string | undefined;
  if (typeof source.end === 'string' && source.end.trim()) {
    const value = source.end.trim();
    if (!isValidExamTime(value) || value <= start) return null;
    end = value;
  }
  const location = cleanText(source.location, MAX_LOCATION_LENGTH);
  const note = cleanText(source.note, MAX_NOTE_LENGTH);
  const exam: ExamEvent = { id, name, kind, date, start };
  if (end) exam.end = end;
  if (location) exam.location = location;
  if (note) exam.note = note;
  return exam;
}

export function createExamId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // 旧 WebView 没有 randomUUID，走下面的兜底
  }
  return `exam-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadExams(): ExamEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const seen = new Set<string>();
    const list: ExamEvent[] = [];
    for (const item of data) {
      const exam = normalizeExam(item);
      if (!exam || seen.has(exam.id)) continue;
      seen.add(exam.id);
      list.push(exam);
    }
    return sortExams(list);
  } catch {
    return [];
  }
}

export function saveExams(exams: ExamEvent[]): boolean {
  try {
    const safe = exams
      .map((exam) => normalizeExam(exam))
      .filter((exam): exam is ExamEvent => exam !== null);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch {
    return false;
  }
}

/** 按日期、开始时间排序；不修改原数组。 */
export function sortExams(exams: ExamEvent[]): ExamEvent[] {
  return [...exams].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.start.localeCompare(b.start) ||
      a.name.localeCompare(b.name),
  );
}

/** 日期落在开学后的第几周；未设置校历或日期无效时返回 null。 */
export function getExamWeek(
  semesterStart: string | undefined,
  date: string,
): number | null {
  if (!semesterStart) return null;
  const start = parseISODate(semesterStart);
  const day = parseISODate(date);
  if (!start || !day) return null;
  const diff = Math.round(
    (Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) -
      Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
      86_400_000,
  );
  if (diff < 0) return null;
  return Math.floor(diff / 7) + 1;
}

export function getExamsForWeek(
  exams: ExamEvent[],
  semesterStart: string | undefined,
  week: number,
): ExamEvent[] {
  if (!Number.isFinite(week) || week < 1) return [];
  return sortExams(
    exams.filter((exam) => getExamWeek(semesterStart, exam.date) === week),
  );
}

export function getExamsForDate(exams: ExamEvent[], date: string): ExamEvent[] {
  return sortExams(exams.filter((exam) => exam.date === date));
}

export function getExamStartDateTime(exam: ExamEvent): Date | null {
  const date = parseISODate(exam.date);
  if (!date) return null;
  const [hours, minutes] = exam.start.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function getExamEndDateTime(exam: ExamEvent): Date | null {
  if (!exam.end) return null;
  const date = parseISODate(exam.date);
  if (!date) return null;
  const [hours, minutes] = exam.end.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function getExamStatus(exam: ExamEvent, nowMs = Date.now()): ExamStatus {
  const start = getExamStartDateTime(exam);
  if (!start) return 'upcoming';
  if (nowMs < start.getTime()) return 'upcoming';
  const end = getExamEndDateTime(exam);
  if (end) return nowMs <= end.getTime() ? 'ongoing' : 'done';
  // 没有结束时间时，考试当天内视为进行中
  const endOfDay = new Date(start);
  endOfDay.setHours(23, 59, 59, 999);
  return nowMs <= endOfDay.getTime() ? 'ongoing' : 'done';
}

export function formatExamCountdown(exam: ExamEvent, nowMs = Date.now()): string {
  const status = getExamStatus(exam, nowMs);
  if (status === 'done') return '已结束';
  if (status === 'ongoing') return '进行中';
  const start = getExamStartDateTime(exam);
  if (!start) return '';
  const minutes = Math.ceil((start.getTime() - nowMs) / 60_000);
  if (minutes <= 0) return '即将开始';
  if (minutes < 60) return `还有 ${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const remainMinutes = minutes % 60;
  if (hours < 24) {
    return `还有 ${hours} 小时${remainMinutes ? ` ${remainMinutes} 分钟` : ''}`;
  }
  const days = Math.floor(hours / 24);
  const remainHours = hours % 24;
  return `还有 ${days} 天${remainHours ? ` ${remainHours} 小时` : ''}`;
}

export function formatExamDateLabel(date: string): string {
  const parsed = parseISODate(date);
  if (!parsed) return date;
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${month}/${day} ${WEEKDAY_NAMES[parsed.getDay()]}`;
}

export function formatExamTimeRange(exam: ExamEvent): string {
  return exam.end ? `${exam.start}–${exam.end}` : exam.start;
}

export function formatExamWeekLabel(
  semesterStart: string | undefined,
  exam: ExamEvent,
): string {
  const week = getExamWeek(semesterStart, exam.date);
  return week === null ? '' : `第 ${week} 周`;
}
