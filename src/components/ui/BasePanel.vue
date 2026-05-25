<script setup lang="ts">
interface Props {
  glass?: boolean
  glow?: boolean
  noPad?: boolean
}

withDefaults(defineProps<Props>(), {
  glass: false,
  glow: false,
  noPad: false,
})
</script>

<template>
  <div
    :class="[
      'base-panel',
      {
        'is-glass': glass,
        'is-glow': glow,
        'no-pad': noPad,
      },
    ]"
  >
    <div v-if="glass" class="glass-shine" />
    <div class="panel-content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.base-panel {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow);
  transition:
    border-color var(--transition-slow),
    box-shadow var(--transition-slow);
}

.base-panel:hover {
  border-color: var(--border);
}

.is-glass {
  background: var(--bg-panel);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

.is-glass .glass-shine {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.035) 0%, transparent 50%);
  pointer-events: none;
}

.is-glass::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.06), transparent);
  pointer-events: none;
}

.is-glow {
  border-color: rgba(45, 212, 191, 0.2);
  box-shadow: var(--shadow-glow);
}

.no-pad {
  padding: 0;
}

:not(.no-pad) .panel-content {
  padding: var(--space-5);
}
</style>
