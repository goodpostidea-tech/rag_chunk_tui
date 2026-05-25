<script setup lang="ts">
import type { CompareResultItem } from '@/api/client'
import BaseDialog from '@/components/ui/BaseDialog.vue'
import ChunkDistributionChart from '@/components/charts/ChunkDistributionChart.vue'
import { computed } from 'vue'

const props = defineProps<{
  strategy: string
  chunks: CompareResultItem['preview'] | null
  loading: boolean
}>()

const emit = defineEmits<{ close: [] }>()

const chunkSizes = computed(() =>
  props.chunks?.map((c) => c.char_length) ?? []
)
</script>

<template>
  <BaseDialog :open="true" :title="`分块预览 — ${strategy}`" position="right" @close="emit('close')">
    <div class="drawer-body">
      <!-- Distribution -->
      <div v-if="chunks?.length" class="dist-section">
        <span class="section-label">Chunk 大小分布</span>
        <ChunkDistributionChart :values="chunkSizes" :height="48" />
        <div class="dist-stats">
          <span>{{ chunks.length }} chunks</span>
          <span>avg {{ Math.round(chunkSizes.reduce((a, b) => a + b, 0) / chunkSizes.length) }} chars</span>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="loading-section">
        <div class="skeleton" style="height: 72px" />
        <div class="skeleton" style="height: 72px" />
        <div class="skeleton" style="height: 60px" />
      </div>

      <!-- Chunks -->
      <div v-else-if="chunks?.length" class="chunks-list">
        <article
          v-for="(chunk, i) in chunks"
          :key="i"
          class="chunk-card"
        >
          <header class="chunk-card-header">
            <span class="chunk-num">#{{ i + 1 }}</span>
            <span class="chunk-size">{{ chunk.char_length }} chars</span>
          </header>
          <pre class="chunk-content">{{ chunk.content }}</pre>
        </article>
      </div>

      <!-- Empty -->
      <div v-else class="empty-section">
        <p>暂无分块数据</p>
      </div>
    </div>
  </BaseDialog>
</template>

<style scoped>
.drawer-body {
  padding: var(--space-5) var(--space-6);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.section-label {
  display: block;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-dim);
  margin-bottom: 0.5rem;
}

.dist-section {
  display: flex;
  flex-direction: column;
}

.dist-stats {
  display: flex;
  justify-content: space-between;
  margin-top: 0.35rem;
  font-size: 0.625rem;
  font-family: var(--mono);
  color: var(--text-dim);
}

/* ── Loading ── */

.loading-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* ── Chunks ── */

.chunks-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.chunk-card {
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  overflow: hidden;
  transition: border-color 0.15s ease;
}

.chunk-card:hover {
  border-color: var(--border);
}

.chunk-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-hover);
}

.chunk-num {
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--text-secondary);
  font-family: var(--mono);
}

.chunk-size {
  font-size: 0.5625rem;
  padding: 0.1rem 0.45rem;
  border-radius: var(--radius-full);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.chunk-content {
  padding: 0.75rem;
  font-size: 0.6875rem;
  line-height: 1.5;
  color: var(--text-secondary);
  max-height: 180px;
  overflow-y: auto;
}

/* ── Empty ── */

.empty-section {
  text-align: center;
  padding: 3rem 0;
}

.empty-section p {
  font-size: 0.875rem;
  color: var(--text-dim);
}
</style>
