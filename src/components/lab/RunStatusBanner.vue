<script setup lang="ts">
defineProps<{
  title: string
  detail: string
  progress: number | null
  indeterminate?: boolean
}>()
</script>

<template>
  <div class="run-status-banner" role="status" aria-live="polite" aria-atomic="true">
    <div class="run-status-icon" aria-hidden="true">
      <span class="run-status-spinner" />
    </div>
    <div class="run-status-body">
      <p class="run-status-title">{{ title }}</p>
      <p class="run-status-detail">{{ detail }}</p>
      <div class="run-status-track" :class="{ 'run-status-track--indeterminate': indeterminate }">
        <div
          v-if="!indeterminate && progress != null"
          class="run-status-fill"
          :style="{ width: `${Math.min(100, Math.max(0, progress))}%` }"
        />
        <div v-else class="run-status-fill run-status-fill--indeterminate" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.run-status-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-4) var(--space-5);
  margin: 0 var(--space-5) var(--space-4);
  border-radius: var(--radius-sm);
  border: 1px solid rgba(45, 212, 191, 0.35);
  background: linear-gradient(
    90deg,
    rgba(45, 212, 191, 0.12) 0%,
    rgba(45, 212, 191, 0.04) 55%,
    transparent 100%
  );
  box-shadow:
    0 0 0 1px rgba(45, 212, 191, 0.08),
    0 4px 24px rgba(45, 212, 191, 0.08);
  animation: runBannerPulse 2s ease-in-out infinite;
}

@keyframes runBannerPulse {
  0%,
  100% {
    border-color: rgba(45, 212, 191, 0.25);
  }
  50% {
    border-color: rgba(45, 212, 191, 0.55);
  }
}

.run-status-icon {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--accent-soft);
}

.run-status-spinner {
  width: 22px;
  height: 22px;
  border: 2.5px solid rgba(45, 212, 191, 0.25);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.75s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.run-status-body {
  flex: 1;
  min-width: 0;
}

.run-status-title {
  margin: 0 0 0.25rem;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--accent);
  letter-spacing: -0.02em;
}

.run-status-detail {
  margin: 0 0 var(--space-3);
  font-size: 0.8125rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

.run-status-track {
  height: 6px;
  border-radius: var(--radius-full);
  background: var(--bg-inset);
  overflow: hidden;
}

.run-status-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--accent) 0%, var(--accent-2) 100%);
  transition: width 0.35s var(--ease-out-expo);
}

.run-status-fill--indeterminate {
  width: 40%;
  animation: runIndeterminate 1.2s ease-in-out infinite;
}

.run-status-track--indeterminate .run-status-fill--indeterminate {
  width: 45%;
}

@keyframes runIndeterminate {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(280%);
  }
}
</style>
