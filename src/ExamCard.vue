<script setup lang="ts">
import { computed } from 'vue';
import type { ExamEvent } from './exam';
import {
  EXAM_KIND_LABEL,
  formatExamCountdown,
  formatExamDateLabel,
  formatExamTimeRange,
  formatExamWeekLabel,
  getExamStatus,
} from './exam';

const props = withDefaults(
  defineProps<{
    exam: ExamEvent;
    semesterStart?: string;
    now: number;
    /** 是否显示编辑/删除按钮（考试总览页使用） */
    actions?: boolean;
    /** 是否显示第 N 周标签 */
    showWeek?: boolean;
  }>(),
  { actions: false, showWeek: true },
);

const emit = defineEmits<{
  edit: [exam: ExamEvent];
  delete: [id: string];
}>();

const kindLabel = computed(() => EXAM_KIND_LABEL[props.exam.kind]);
const weekLabel = computed(() =>
  props.showWeek ? formatExamWeekLabel(props.semesterStart, props.exam) : '',
);
const status = computed(() => getExamStatus(props.exam, props.now));
const countdown = computed(() => formatExamCountdown(props.exam, props.now));
const dateLabel = computed(() => formatExamDateLabel(props.exam.date));
const timeRange = computed(() => formatExamTimeRange(props.exam));

function activate() {
  emit('edit', props.exam);
}
</script>

<template>
  <article
    class="exam-card"
    :class="[exam.kind, status]"
    role="button"
    tabindex="0"
    :aria-label="`${kindLabel}：${exam.name}，${dateLabel} ${timeRange}`"
    @click="activate"
    @keydown.enter.prevent="activate"
    @keydown.space.prevent="activate"
  >
    <div class="exam-card-head">
      <span class="exam-kind">{{ kindLabel }}</span>
      <span v-if="weekLabel" class="exam-week">{{ weekLabel }}</span>
      <span class="exam-countdown">{{ countdown }}</span>
    </div>
    <h3 class="exam-card-title">{{ exam.name }}</h3>
    <p class="exam-card-meta">
      <span>{{ dateLabel }}</span>
      <span>{{ timeRange }}</span>
    </p>
    <p v-if="exam.location" class="exam-card-meta exam-card-place">
      <span>地点</span>
      <span>{{ exam.location }}</span>
    </p>
    <p v-if="exam.note" class="exam-card-note">{{ exam.note }}</p>
    <div v-if="actions" class="exam-card-actions">
      <button type="button" class="exam-action" @click.stop="emit('edit', exam)">
        编辑
      </button>
      <button
        type="button"
        class="exam-action danger"
        @click.stop="emit('delete', exam.id)"
      >
        删除
      </button>
    </div>
  </article>
</template>

<style scoped>
.exam-card {
  --exam-accent: var(--brand);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-left: 4px solid var(--exam-accent);
  border-radius: 12px;
  background: #fff;
  color: var(--text);
  cursor: pointer;
  text-align: left;
  outline: none;
}

.exam-card.exam {
  --exam-accent: #e8892b;
}

.exam-card.quiz {
  --exam-accent: var(--brand);
}

.exam-card:active {
  transform: scale(0.995);
}

.exam-card:focus-visible {
  box-shadow: 0 0 0 3px var(--brand-ring);
}

.exam-card.done {
  opacity: 0.62;
}

.exam-card.ongoing {
  box-shadow: 0 0 0 2px rgba(232, 137, 43, 0.18);
}

.exam-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.exam-kind {
  padding: 4px 7px;
  border-radius: 999px;
  background: #fff3e6;
  color: #b45309;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.exam-card.quiz .exam-kind {
  background: var(--brand-soft);
  color: var(--brand);
}

.exam-week {
  color: var(--muted);
  font-size: 11px;
}

.exam-countdown {
  margin-left: auto;
  color: var(--muted);
  font-size: 11px;
  white-space: nowrap;
}

.exam-card.upcoming .exam-countdown {
  color: var(--brand);
}

.exam-card.ongoing .exam-countdown {
  color: #b45309;
  font-weight: 600;
}

.exam-card-title {
  margin: 0;
  font-size: 16px;
  line-height: 1.3;
}

.exam-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.exam-card-place span:first-child {
  flex: none;
}

.exam-card-note {
  margin: 0;
  color: var(--text);
  font-size: 12px;
  line-height: 1.45;
  opacity: 0.78;
  overflow-wrap: anywhere;
}

.exam-card-actions {
  display: flex;
  gap: 8px;
  margin-top: 2px;
}

.exam-action {
  padding: 5px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  color: var(--text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.exam-action.danger {
  border-color: #f1c4bd;
  color: #b42318;
}
</style>
