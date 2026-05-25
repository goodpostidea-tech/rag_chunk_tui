<script setup lang="ts">
interface Props {
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  loading: false,
  disabled: false,
})
</script>

<template>
  <button
    :class="[
      'base-btn',
      `variant-${variant}`,
      `size-${size}`,
      { loading: props.loading },
    ]"
    :disabled="props.disabled || props.loading"
  >
    <span
      v-if="props.loading"
      class="btn-spinner"
    />
    <slot />
  </button>
</template>

<style scoped>
.base-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  font-weight: 500;
  border-radius: var(--radius-sm);
  transition:
    background var(--transition),
    border-color var(--transition),
    color var(--transition),
    box-shadow var(--transition),
    transform 0.15s ease;
  cursor: pointer;
  border: none;
  font-family: inherit;
  position: relative;
  overflow: hidden;
}

.base-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.base-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  transform: none !important;
}

/* ── Sizes ── */

.size-sm {
  font-size: 0.75rem;
  padding: 0.3rem 0.85rem;
  min-height: 34px;
}

.size-md {
  font-size: 0.875rem;
  padding: 0.45rem 1.2rem;
  min-height: 42px;
}

.size-lg {
  font-size: 0.9375rem;
  padding: 0.6rem 1.5rem;
  min-height: 48px;
}

/* ── Variants ── */

.variant-primary {
  background: linear-gradient(135deg, var(--accent) 0%, #0d9488 100%);
  color: var(--text-on-accent);
  font-weight: 600;
  box-shadow: 0 2px 12px rgba(45, 212, 191, 0.2);
}

.variant-primary::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, transparent 50%);
  opacity: 0;
  transition: opacity var(--transition);
}

.variant-primary:hover:not(:disabled) {
  box-shadow: 0 4px 24px rgba(45, 212, 191, 0.35);
  filter: brightness(1.05);
}

.variant-primary:hover:not(:disabled)::after {
  opacity: 1;
}

.variant-secondary {
  background: var(--bg-hover);
  color: var(--text-secondary);
  border: 1px solid var(--border);
  font-weight: 500;
}

.variant-secondary:hover:not(:disabled) {
  border-color: var(--accent-subtle);
  color: var(--accent);
  background: var(--accent-soft);
}

.variant-ghost {
  background: transparent;
  color: var(--text-dim);
}

.variant-ghost:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text);
}

/* ── Spinner ── */

.loading {
  pointer-events: none;
}

.btn-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: rotate 0.6s linear infinite;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
