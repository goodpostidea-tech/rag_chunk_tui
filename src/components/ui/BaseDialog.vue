<script setup lang="ts">
import {
  TransitionRoot,
  TransitionChild,
  Dialog,
  DialogPanel,
  DialogTitle,
} from '@headlessui/vue'
import { computed } from 'vue'

interface Props {
  open: boolean
  title?: string
  description?: string
  position?: 'right' | 'center'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  panelClass?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  description: '',
  position: 'right',
  size: 'md',
  panelClass: '',
})

const emit = defineEmits<{ close: [] }>()

const sizeClass = computed(() => {
  if (props.position === 'right') return ''
  const map = {
    sm: 'dialog-panel--sm',
    md: 'dialog-panel--md',
    lg: 'dialog-panel--lg',
    xl: 'dialog-panel--xl',
  }
  return map[props.size]
})
</script>

<template>
  <TransitionRoot :show="open" as="template">
    <Dialog class="dialog-root" @close="emit('close')">
      <TransitionChild
        as="template"
        enter="ease-out duration-250"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="ease-in duration-200"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="dialog-overlay" aria-hidden="true" />
      </TransitionChild>

      <div class="dialog-container">
        <div
          :class="[
            'dialog-positioner',
            position === 'right' ? 'dialog-positioner--right' : 'dialog-positioner--center',
          ]"
        >
          <TransitionChild
            as="template"
            :enter="position === 'right' ? 'ease-out duration-300' : 'ease-out duration-250'"
            :enter-from="position === 'right' ? 'translate-x-full' : 'opacity-0 scale-[0.96] translate-y-2'"
            :enter-to="position === 'right' ? 'translate-x-0' : 'opacity-100 scale-100 translate-y-0'"
            :leave="position === 'right' ? 'ease-in duration-200' : 'ease-in duration-200'"
            :leave-from="position === 'right' ? 'translate-x-0' : 'opacity-100 scale-100 translate-y-0'"
            :leave-to="position === 'right' ? 'translate-x-full' : 'opacity-0 scale-[0.96] translate-y-2'"
          >
            <DialogPanel
              :class="[
                'dialog-panel',
                position === 'right' ? 'dialog-panel--drawer' : 'dialog-panel--modal',
                sizeClass,
                panelClass,
              ]"
            >
              <header v-if="title" class="dialog-header">
                <div class="dialog-header-text">
                  <DialogTitle class="dialog-title">{{ title }}</DialogTitle>
                  <p v-if="description" class="dialog-description">{{ description }}</p>
                </div>
                <button
                  type="button"
                  class="dialog-close-btn"
                  @click="emit('close')"
                  aria-label="关闭"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </header>
              <div
                :class="[
                  'dialog-body',
                  position === 'right' ? 'dialog-body--drawer' : 'dialog-body--modal',
                ]"
              >
                <slot />
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<style scoped>
.dialog-root {
  position: relative;
  z-index: var(--z-drawer);
}

.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(8, 10, 14, 0.72);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.dialog-container {
  position: fixed;
  inset: 0;
  overflow: hidden;
}

.dialog-positioner {
  display: flex;
  min-height: 100%;
}

.dialog-positioner--center {
  align-items: center;
  justify-content: center;
  padding: var(--space-6) var(--space-4);
}

.dialog-positioner--right {
  justify-content: flex-end;
}

.dialog-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: min(90vh, 720px);
  background: var(--bg-panel-elevated);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-glow-lg);
  outline: none;
}

.dialog-panel--modal {
  width: 100%;
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.dialog-panel--modal::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--accent-subtle), transparent);
  pointer-events: none;
}

.dialog-panel--sm {
  max-width: 400px;
}

.dialog-panel--md {
  max-width: 520px;
}

.dialog-panel--lg {
  max-width: 640px;
}

.dialog-panel--xl {
  max-width: 760px;
}

.dialog-panel--drawer {
  width: 100%;
  max-width: 32rem;
  height: 100%;
  border-left: 1px solid var(--border-subtle);
  border-radius: 0;
}

.dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-5) var(--space-6) var(--space-4);
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.dialog-header-text {
  min-width: 0;
}

.dialog-title {
  font-size: 1.0625rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text);
  line-height: 1.3;
}

.dialog-description {
  margin: 0.35rem 0 0;
  font-size: 0.8125rem;
  color: var(--text-dim);
  line-height: 1.45;
}

.dialog-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  min-height: auto;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--text-dim);
  transition: background 0.15s ease, color 0.15s ease;
}

.dialog-close-btn:hover {
  background: var(--bg-hover);
  color: var(--text);
}

.dialog-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.dialog-body--modal {
  padding: var(--space-5) var(--space-6) var(--space-6);
}

.dialog-body--drawer {
  overflow-y: auto;
  height: calc(100% - 4.25rem);
}
</style>
