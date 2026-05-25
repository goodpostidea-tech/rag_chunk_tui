<script setup lang="ts">
/**
 * Inline SVG icons (Lucide-style stroke). No emoji — per ui-ux-pro-max.
 */
defineProps<{
  name:
    | 'logo'
    | 'dashboard'
    | 'settings'
    | 'chunk'
    | 'compare'
    | 'eval'
    | 'papers'
    | 'api'
    | 'chevron'
    | 'menu'
    | 'close'
    | 'spark'
    | 'database'
    | 'layers'
    | 'chart'
    | 'file'
    | 'check'
    | 'alert'
  size?: number
}>()
</script>

<template>
  <svg
    class="app-icon"
    :width="size ?? 20"
    :height="size ?? 20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <!-- logo -->
    <template v-if="name === 'logo'">
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </template>
    <template v-else-if="name === 'dashboard'">
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </template>
    <template v-else-if="name === 'settings'">
      <circle cx="12" cy="12" r="3" />
      <path
        d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
      />
    </template>
    <template v-else-if="name === 'chunk'">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M9 12h6M9 16h6M9 8h6" />
    </template>
    <template v-else-if="name === 'compare'">
      <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </template>
    <template v-else-if="name === 'eval'">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </template>
    <template v-else-if="name === 'papers'">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </template>
    <template v-else-if="name === 'api'">
      <path d="M12 22v-5M12 7V2M5 12H2M22 12h-3M7 7 4 4M20 20l-3-3M7 17l-3 3M20 4l-3 3" />
    </template>
    <template v-else-if="name === 'chevron'">
      <path d="m9 18 6-6-6-6" />
    </template>
    <template v-else-if="name === 'menu'">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </template>
    <template v-else-if="name === 'close'">
      <path d="M18 6 6 18M6 6l12 12" />
    </template>
    <template v-else-if="name === 'spark'">
      <path d="m12 3-1.9 5.8H4.4l4.8 3.5-1.9 5.8L12 14.5l4.7 3.6-1.9-5.8 4.8-3.5H13.9L12 3z" />
    </template>
    <template v-else-if="name === 'database'">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
      <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
    </template>
    <template v-else-if="name === 'layers'">
      <path d="m12.83 2.18 8.49 4.91a1 1 0 0 1 0 1.73l-8.49 4.91a2 2 0 0 1-2 0L2.34 8.82a1 1 0 0 1 0-1.73l8.49-4.91a2 2 0 0 1 2 0z" />
      <path d="m2.34 12.82 8.49 4.91a2 2 0 0 0 2 0l8.49-4.91" />
      <path d="m2.34 17.82 8.49 4.91a2 2 0 0 0 2 0l8.49-4.91" />
    </template>
    <template v-else-if="name === 'chart'">
      <path d="M3 3v18h18" />
      <path d="M7 16v-4M12 16V8M17 16v-6" />
    </template>
    <template v-else-if="name === 'file'">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </template>
    <template v-else-if="name === 'check'">
      <path d="M20 6 9 17l-5-5" />
    </template>
    <template v-else-if="name === 'alert'">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </template>
  </svg>
</template>

<style scoped>
.app-icon {
  flex-shrink: 0;
  display: block;
}
</style>
