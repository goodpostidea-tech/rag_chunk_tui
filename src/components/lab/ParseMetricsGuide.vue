<script setup lang="ts">
import { ref, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { PARSE_DOC_PROFILES, PARSE_METRIC_HELP } from '@/config/parseMetricsHelp'

const props = withDefaults(
  defineProps<{
    defaultOpen?: boolean
    compact?: boolean
  }>(),
  { defaultOpen: false, compact: false }
)

const expanded = ref(props.defaultOpen)
const profileExpanded = ref(false)

watch(
  () => props.defaultOpen,
  (v) => {
    expanded.value = v
  }
)
</script>

<template>
  <section class="metrics-guide panel-glass" :class="{ 'is-open': expanded }">
    <button
      type="button"
      class="metrics-guide-trigger"
      :aria-expanded="expanded"
      aria-controls="parse-metrics-guide-body"
      @click="expanded = !expanded"
    >
      <span class="metrics-guide-chevron" :class="{ open: expanded }" aria-hidden="true">
        <AppIcon name="chevron" :size="18" />
      </span>
      <span class="metrics-guide-text">
        <span class="metrics-guide-title">评测指标说明</span>
        <span class="metrics-guide-action">
          {{ expanded ? '收起' : '点击展开' }}
        </span>
        <span class="metrics-guide-sub">
          {{ expanded ? '完整性、表格、标题的计算方式与局限' : '了解完整性、表格、标题如何计算（相对对比，非金标准）' }}
        </span>
      </span>
      <span class="metrics-guide-tag">相对对比</span>
    </button>

    <div
      v-show="expanded"
      id="parse-metrics-guide-body"
      class="metrics-guide-body"
      :class="{ compact }"
    >
      <p class="metrics-guide-lead">
        同一文件上并行跑多种解析器，指标均在<strong>本次参与对比的解析器之间</strong>归一化，用于选型参考，不代表与原始 PDF 的字面一致率。
      </p>

      <div class="metrics-grid">
        <article v-for="item in PARSE_METRIC_HELP" :key="item.id" class="metric-card">
          <h3 class="metric-card-label">{{ item.label }}</h3>
          <p class="metric-card-formula">{{ item.formula }}</p>
          <p class="metric-card-note">{{ item.note }}</p>
        </article>
      </div>

      <div class="doc-profile-block">
        <button
          type="button"
          class="doc-profile-trigger"
          :aria-expanded="profileExpanded"
          @click="profileExpanded = !profileExpanded"
        >
          <span class="metrics-guide-chevron sm" :class="{ open: profileExpanded }" aria-hidden="true">
            <AppIcon name="chevron" :size="14" />
          </span>
          文档画像（doc_profile）
          <span class="doc-profile-action">{{ profileExpanded ? '收起' : '展开' }}</span>
        </button>
        <div v-show="profileExpanded" class="doc-profile-body">
          <p class="metric-card-note">
            未手动填写时，根据<strong>文件名关键词</strong>推断，仅作分类标签，不参与打分。
          </p>
          <ul class="profile-list">
            <li v-for="p in PARSE_DOC_PROFILES" :key="p.id">
              <code>{{ p.id }}</code> — {{ p.desc }}
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.metrics-guide {
  padding: 0;
  overflow: hidden;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.metrics-guide.is-open {
  border-color: color-mix(in srgb, var(--accent) 35%, var(--border-subtle));
}

.metrics-guide-trigger {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.85rem 1.15rem;
  margin: 0;
  border: none;
  background: var(--surface-inset);
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.metrics-guide-trigger:hover {
  background: color-mix(in srgb, var(--accent) 8%, var(--surface-inset));
}

.metrics-guide-trigger:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.metrics-guide-chevron {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: var(--radius-sm);
  background: var(--surface-panel);
  border: 1px solid var(--border-subtle);
  color: var(--accent);
  transition: transform 0.2s ease, background 0.15s ease;
}

.metrics-guide-chevron.sm {
  width: 1.35rem;
  height: 1.35rem;
}

.metrics-guide-chevron.open {
  transform: rotate(90deg);
}

.metrics-guide-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.metrics-guide-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-primary);
}

.metrics-guide-action {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--accent);
}

.metrics-guide-sub {
  font-size: 0.72rem;
  color: var(--text-muted);
  line-height: 1.4;
}

.metrics-guide-tag {
  flex-shrink: 0;
  font-size: 0.68rem;
  padding: 0.2rem 0.5rem;
  border-radius: var(--radius-xs, 4px);
  background: var(--surface-panel);
  border: 1px solid var(--border-subtle);
  color: var(--text-muted);
}

.metrics-guide-body {
  padding: 0 1.15rem 1.15rem;
  border-top: 1px solid var(--border-subtle);
}

.metrics-guide-body.compact .metrics-grid {
  grid-template-columns: 1fr;
}

.metrics-guide-lead {
  margin: 0.85rem 0 1rem;
  font-size: 0.8rem;
  line-height: 1.55;
  color: var(--text-secondary);
}

.metrics-guide-lead strong {
  color: var(--text-primary);
  font-weight: 600;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.65rem;
}

.metric-card {
  padding: 0.65rem 0.75rem;
  background: var(--surface-inset);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
}

.metric-card-label {
  margin: 0 0 0.35rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent);
}

.metric-card-formula {
  margin: 0 0 0.35rem;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--text-primary);
  font-family: var(--mono, ui-monospace, monospace);
}

.metric-card-note {
  margin: 0;
  font-size: 0.72rem;
  line-height: 1.5;
  color: var(--text-muted);
}

.doc-profile-block {
  margin-top: 1rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.doc-profile-trigger {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.5rem 0.65rem;
  border: none;
  background: var(--surface-inset);
  font-size: 0.8rem;
  color: var(--text-secondary);
  cursor: pointer;
  text-align: left;
}

.doc-profile-trigger:hover {
  color: var(--accent);
}

.doc-profile-action {
  margin-left: auto;
  font-size: 0.7rem;
  color: var(--accent);
}

.doc-profile-body {
  padding: 0.5rem 0.75rem 0.75rem;
  border-top: 1px solid var(--border-subtle);
}

.profile-list {
  margin: 0.35rem 0 0;
  padding-left: 1.25rem;
  color: var(--text-muted);
  font-size: 0.72rem;
  line-height: 1.6;
}

.profile-list code {
  font-size: 0.68rem;
  color: var(--text-secondary);
}
</style>
