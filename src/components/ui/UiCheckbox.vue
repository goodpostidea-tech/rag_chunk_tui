<script setup lang="ts">
const model = defineModel<boolean>({ default: false })

defineProps<{
  disabled?: boolean
  /** 无障碍标签 */
  label?: string
}>()
</script>

<template>
  <label class="ui-checkbox-wrap" :class="{ disabled }">
    <input
      v-model="model"
      type="checkbox"
      class="ui-checkbox-input"
      :disabled="disabled"
    />
    <span v-if="label || $slots.default" class="ui-checkbox-label">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>

<style scoped>
.ui-checkbox-wrap {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  user-select: none;
}

.ui-checkbox-wrap.disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ui-checkbox-input {
  appearance: none;
  -webkit-appearance: none;
  width: 1rem;
  height: 1rem;
  margin: 0;
  flex-shrink: 0;
  border: 1.5px solid var(--border-strong, rgba(255, 255, 255, 0.28));
  border-radius: 3px;
  background-color: var(--bg-panel, #232d3f);
  background-image: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.ui-checkbox-input:checked {
  background-color: var(--accent);
  border-color: var(--accent);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23081810' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3.5 8.5 6.5 11.5 12.5 4.5'/%3E%3C/svg%3E");
  background-size: 0.65rem;
  background-position: center;
  background-repeat: no-repeat;
}

.ui-checkbox-input:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 45%, transparent);
}

.ui-checkbox-input:disabled {
  cursor: not-allowed;
}

.ui-checkbox-label {
  font-size: inherit;
  color: inherit;
  line-height: 1.2;
}
</style>
