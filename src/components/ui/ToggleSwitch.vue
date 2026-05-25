<script setup lang="ts">
interface Props {
  modelValue: boolean
  label?: string
  size?: 'xs' | 'sm' | 'md'
}

withDefaults(defineProps<Props>(), {
  label: '',
  size: 'md',
})

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

function toggle(current: boolean) {
  emit('update:modelValue', !current)
}
</script>

<template>
  <!-- 整个 label 是可点击区域，不只是那个小轨道 -->
  <label
    class="toggle-label"
    :class="[`size-${size}`, { on: modelValue }]"
    @click.prevent="toggle(modelValue)"
  >
    <button
      type="button"
      role="switch"
      :aria-checked="modelValue"
      :class="['toggle-track', { on: modelValue }]"
      tabindex="0"
      @keydown.enter.prevent="toggle(modelValue)"
      @keydown.space.prevent="toggle(modelValue)"
    >
      <span class="toggle-thumb" />
      <span class="toggle-glow" />
    </button>
    <span class="toggle-text" :class="{ active: modelValue }">
      <span v-if="modelValue" class="toggle-dot on" />
      <span v-else class="toggle-dot off" />
      {{ label || (modelValue ? 'On' : 'Off') }}
    </span>
  </label>
</template>

<style scoped>
/* ═══════════════════════════════════════════════════
   TOGGLE SWITCH — 整行可点击 + 明确 hover 反馈
   ═══════════════════════════════════════════════════ */

.toggle-label {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  cursor: pointer;
  user-select: none;
  isolation: isolate;
  /* 可点击区域的视觉反馈 */
  padding: 0.25rem 0.35rem;
  margin: -0.25rem -0.35rem;
  border-radius: var(--radius-xs);
  transition: background 0.15s ease;
}

.toggle-label:hover {
  background: var(--bg-hover);
}

.toggle-label:active {
  background: var(--bg-input);
}

/* ── Track ── */

.toggle-track {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  border-radius: var(--radius-full);
  border: none;
  cursor: pointer;
  overflow: visible;
  /* 关闭态：深色底 + 内凹槽 */
  background: var(--bg-input);
  box-shadow:
    inset 0 0 0 1px var(--border),
    inset 0 1px 3px rgba(0, 0, 0, 0.25);
  transition: all 0.25s var(--ease-out-expo);
  /* 整个 label hover 时轨道也亮一下 */
}

.toggle-label:hover .toggle-track {
  box-shadow:
    inset 0 0 0 1px var(--text-dim),
    inset 0 1px 3px rgba(0, 0, 0, 0.2);
}

.toggle-track.on {
  background: linear-gradient(135deg, var(--accent) 0%, #0d9488 100%);
  box-shadow:
    inset 0 0 0 1px rgba(45, 212, 191, 0.4),
    0 2px 12px rgba(45, 212, 191, 0.25);
}

.toggle-label:hover .toggle-track.on {
  box-shadow:
    inset 0 0 0 1px rgba(45, 212, 191, 0.5),
    0 4px 18px rgba(45, 212, 191, 0.35);
}

.toggle-track:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: 3px;
}

/* ── Thumb ── */

.toggle-thumb {
  position: relative;
  display: inline-block;
  border-radius: 50%;
  background: linear-gradient(180deg, #f9fafb 0%, #e5e7eb 100%);
  box-shadow:
    0 1.5px 3px rgba(0, 0, 0, 0.2),
    0 0 0 1px rgba(0, 0, 0, 0.08);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  z-index: 1;
}

.toggle-track.on .toggle-thumb {
  background: linear-gradient(180deg, #ffffff 0%, #f0fdfa 100%);
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.25),
    0 0 0 1px rgba(45, 212, 191, 0.2),
    0 0 10px rgba(45, 212, 191, 0.18);
}

/* ── Glow ripple ── */

.toggle-glow {
  position: absolute;
  inset: -3px;
  border-radius: var(--radius-full);
  background: radial-gradient(circle at 75% 50%, rgba(45, 212, 191, 0.3), transparent 70%);
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
}

.toggle-track.on .toggle-glow {
  opacity: 1;
}

/* ── Sizes ── */

/* xs */
.size-xs .toggle-track {
  height: 1rem;
  width: 1.75rem;
  padding: 0;
}

.size-xs .toggle-thumb {
  height: 0.6875rem;
  width: 0.6875rem;
  margin-left: 0.15625rem;
}

.size-xs .toggle-track.on .toggle-thumb {
  transform: translateX(0.75rem);
}

/* sm */
.size-sm .toggle-track {
  height: 1.25rem;
  width: 2.25rem;
  padding: 0;
}

.size-sm .toggle-thumb {
  height: 0.875rem;
  width: 0.875rem;
  margin-left: 0.1875rem;
}

.size-sm .toggle-track.on .toggle-thumb {
  transform: translateX(1rem);
}

/* md */
.size-md .toggle-track {
  height: 1.5rem;
  width: 2.75rem;
  padding: 0;
}

.size-md .toggle-thumb {
  height: 1.125rem;
  width: 1.125rem;
  margin-left: 0.1875rem;
}

.size-md .toggle-track.on .toggle-thumb {
  transform: translateX(1.25rem);
}

/* ── Status indicator dot ── */

.toggle-text {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8125rem;
  color: var(--text-secondary);
  transition: color 0.2s ease;
  line-height: 1;
}

.toggle-label:hover .toggle-text {
  color: var(--text);
}

.toggle-text.active {
  color: var(--accent);
  font-weight: 500;
}

.toggle-label:hover .toggle-text.active {
  color: var(--accent-2);
}

.toggle-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  transition: background 0.2s ease;
}

.toggle-dot.on {
  background: var(--accent);
  box-shadow: 0 0 4px rgba(45, 212, 191, 0.5);
}

.toggle-dot.off {
  background: var(--text-dim);
}
</style>
