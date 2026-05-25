<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import WorkspaceSwitcher from '@/components/ui/WorkspaceSwitcher.vue'
import {
  PRIMARY_NAV,
  getPrimaryNav,
  groupNavChildren,
  buildNavRoute,
  type PrimaryNavId,
} from '@/config/navigation'

const props = defineProps<{
  primary: PrimaryNavId
  sub: string
}>()

const emit = defineEmits<{ navigate: [route: string] }>()

const apiOk = ref<boolean | null>(null)
const mobileOpen = ref(false)

const activePrimary = computed(() => getPrimaryNav(props.primary) ?? PRIMARY_NAV[0])

const subSections = computed(() => {
  const children = activePrimary.value.children ?? []
  return groupNavChildren(children)
})

const hasSubNav = computed(() => (activePrimary.value.children?.length ?? 0) > 0)

const activeSubMeta = computed(() =>
  activePrimary.value.children?.find((c) => c.id === props.sub)
)

function goPrimary(id: PrimaryNavId) {
  emit('navigate', buildNavRoute(id))
  mobileOpen.value = false
}

function goSub(childId: string) {
  emit('navigate', buildNavRoute(props.primary, childId))
  mobileOpen.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') mobileOpen.value = false
}

onMounted(async () => {
  document.addEventListener('keydown', onKeydown)
  try {
    const res = await fetch(`${import.meta.env.VITE_API_BASE ?? '/api'}/health`)
    apiOk.value = res.ok
  } catch {
    apiOk.value = false
  }
})

onUnmounted(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <a href="#main-content" class="skip-link">跳到主内容</a>

  <div class="shell">
    <!-- Mobile top bar -->
    <header class="mobile-bar">
      <button
        type="button"
        class="mobile-menu-btn"
        :aria-expanded="mobileOpen"
        aria-controls="app-navigation"
        aria-label="打开菜单"
        @click="mobileOpen = true"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <div class="mobile-brand">
        <span class="mobile-logo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </span>
        <span class="mobile-brand-text">
          <span class="mobile-brand-primary">{{ activePrimary.label }}</span>
          <span v-if="activeSubMeta" class="mobile-brand-sub">{{ activeSubMeta.label }}</span>
        </span>
      </div>

      <div class="mobile-status-dot" :class="{ ok: apiOk, err: apiOk === false }" />
    </header>

    <Transition name="fade">
      <div
        v-if="mobileOpen"
        class="nav-overlay"
        @click="mobileOpen = false"
      />
    </Transition>

    <!-- Navigation: primary rail + secondary sub-menu -->
    <aside
      id="app-navigation"
      class="nav-aside"
      :class="{ open: mobileOpen }"
      aria-label="应用导航"
    >
      <!-- Primary rail -->
      <div class="nav-primary">
        <div class="nav-brand">
          <div class="brand-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </div>
          <div class="brand-text">
            <strong>Rag Chunk</strong>
            <span>Lab</span>
          </div>
          <button
            type="button"
            class="nav-close"
            aria-label="关闭菜单"
            @click="mobileOpen = false"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="nav-divider nav-divider--horizontal" role="separator" />

        <p class="nav-tier-label">一级菜单</p>
        <nav class="nav-primary-list" aria-label="一级菜单">
          <button
            v-for="item in PRIMARY_NAV"
            :key="item.id"
            type="button"
            class="nav-primary-item"
            :class="{ active: primary === item.id }"
            :aria-current="primary === item.id ? 'true' : undefined"
            :title="item.label"
            @click="goPrimary(item.id)"
          >
            <span class="nav-primary-icon" aria-hidden="true">
              <AppIcon :name="item.icon" :size="20" />
            </span>
            <span class="nav-primary-label">{{ item.label }}</span>
          </button>
        </nav>

        <div class="nav-divider nav-divider--horizontal" role="separator" />

        <div class="nav-primary-footer">
          <div class="api-status">
            <span class="api-dot" :class="{ ok: apiOk, err: apiOk === false }" />
            <span class="api-text">
              {{ apiOk === null ? '检测中…' : apiOk ? 'API 已连接' : 'API 未连接' }}
            </span>
          </div>
          <WorkspaceSwitcher />
        </div>
      </div>

      <div
        v-if="hasSubNav"
        class="nav-column-split"
        role="separator"
        aria-orientation="vertical"
        aria-label="一级与二级菜单分隔"
      />

      <!-- Secondary sub-menu -->
      <div v-if="hasSubNav" class="nav-sub">
        <header class="nav-sub-header">
          <p class="nav-tier-label nav-tier-label--sub">二级菜单</p>
          <h2 class="nav-sub-title">{{ activePrimary.label }}</h2>
          <p class="nav-sub-desc">{{ activePrimary.desc }}</p>
        </header>

        <div class="nav-divider nav-divider--horizontal nav-divider--inset" role="separator" />

        <nav class="nav-sub-list" aria-label="二级菜单">
          <template v-for="(section, sIdx) in subSections" :key="sIdx">
            <div
              v-if="sIdx > 0"
              class="nav-divider nav-divider--horizontal nav-divider--section"
              role="separator"
            />
            <span v-if="section.title" class="nav-sub-section">{{ section.title }}</span>
            <button
              v-for="child in section.items"
              :key="child.id"
              type="button"
              class="nav-sub-item"
              :class="{ active: sub === child.id }"
              :aria-current="sub === child.id ? 'page' : undefined"
              @click="goSub(child.id)"
            >
              <span class="nav-sub-item-label">{{ child.label }}</span>
              <span v-if="child.desc" class="nav-sub-item-desc">{{ child.desc }}</span>
            </button>
          </template>
        </nav>
      </div>
    </aside>

    <main id="main-content" class="content" tabindex="-1">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  width: 100%;
  min-height: 100dvh;
}

/* ── Navigation aside (primary + sub) ── */

.nav-aside {
  display: flex;
  flex-shrink: 0;
  height: 100dvh;
  position: sticky;
  top: 0;
  z-index: var(--z-sidebar);
  background: var(--bg-nav-primary);
}

.nav-primary {
  width: var(--nav-primary-w);
  display: flex;
  flex-direction: column;
  padding: var(--space-4) 0;
  background: var(--bg-nav-primary);
}

/* 一级 | 二级 列间强分割 */
.nav-column-split {
  width: 1px;
  flex-shrink: 0;
  align-self: stretch;
  background: var(--nav-split);
  box-shadow:
    1px 0 0 rgba(0, 0, 0, 0.35),
    inset 1px 0 0 rgba(255, 255, 255, 0.04);
}

.nav-divider {
  flex-shrink: 0;
  background: var(--nav-split);
}

.nav-divider--horizontal {
  height: 1px;
  margin: var(--space-3) var(--space-3);
  background: var(--border-strong);
  box-shadow: none;
}

.nav-divider--inset {
  margin: 0 var(--space-4) var(--space-4);
}

.nav-divider--section {
  margin: var(--space-3) var(--space-4);
}

.nav-tier-label {
  margin: 0;
  padding: 0 var(--space-2) var(--space-2);
  font-size: 0.5625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--text-dim);
  text-align: center;
  opacity: 0.85;
}

.nav-tier-label--sub {
  text-align: left;
  padding: 0 0 var(--space-2);
  color: rgba(45, 212, 191, 0.55);
}

.nav-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0 var(--space-2) var(--space-4);
  margin-bottom: var(--space-2);
  position: relative;
}

.brand-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--accent-soft) 0%, rgba(45, 212, 191, 0.18) 100%);
  color: var(--accent);
  box-shadow: 0 0 20px rgba(45, 212, 191, 0.12);
}

.brand-text {
  text-align: center;
  line-height: 1.2;
}

.brand-text strong {
  display: block;
  font-size: 0.625rem;
  font-weight: 700;
  color: var(--text);
  letter-spacing: 0.04em;
}

.brand-text span {
  font-size: 0.5625rem;
  color: var(--text-dim);
}

.nav-close {
  display: none;
}

.nav-primary-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 var(--space-2);
}

.nav-primary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  width: 100%;
  padding: 0.65rem 0.35rem;
  min-height: auto;
  background: transparent;
  color: var(--text-dim);
  border-radius: var(--radius-sm);
  transition: background 0.15s ease, color 0.15s ease;
}

.nav-primary-item:hover {
  background: var(--bg-hover);
  color: var(--text-secondary);
}

.nav-primary-item.active {
  background: var(--accent-soft);
  color: var(--accent);
}

.nav-primary-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-primary-label {
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-primary-item.active .nav-primary-label {
  color: var(--accent);
}

.nav-primary-footer {
  padding: var(--space-3) var(--space-2) 0;
  margin-top: auto;
}

.api-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: var(--space-3);
  font-size: 0.5625rem;
  color: var(--text-dim);
  text-align: center;
}

.api-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-dim);
}

.api-dot.ok {
  background: var(--success);
  box-shadow: 0 0 8px rgba(52, 211, 153, 0.5);
}

.api-dot.err {
  background: var(--danger);
}

.api-text {
  line-height: 1.3;
  max-width: 64px;
}

.nav-primary-footer :deep(.ws-switcher) {
  width: 100%;
}

.nav-primary-footer :deep(.ws-trigger) {
  width: 100%;
  justify-content: center;
  padding: 0.35rem 0.3rem;
  font-size: 0.5625rem;
}

.nav-primary-footer :deep(.ws-trigger-label) {
  max-width: 52px;
}

.nav-primary-footer :deep(.ws-dropdown) {
  left: 0;
  right: auto;
  min-width: 220px;
}

/* Secondary sub-menu */

.nav-sub {
  width: var(--nav-sub-w);
  display: flex;
  flex-direction: column;
  padding: var(--space-5) 0 var(--space-4);
  overflow-y: auto;
  background: var(--bg-nav-sub);
  border-right: 1px solid var(--border);
  box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.04);
}

.nav-sub-header {
  padding: 0 var(--space-5) var(--space-4);
}

.nav-sub-title {
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.02em;
  margin: 0;
  line-height: 1.3;
}

.nav-sub-desc {
  margin: 0.35rem 0 0;
  font-size: 0.6875rem;
  color: var(--text-dim);
  line-height: 1.45;
}

.nav-sub-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 0 var(--space-3) 0 var(--space-4);
}

.nav-sub-section {
  font-size: 0.5625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-dim);
  padding: var(--space-2) var(--space-2) var(--space-2);
}

.nav-sub-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.12rem;
  width: 100%;
  text-align: left;
  padding: 0.5rem 0.75rem 0.5rem 1.1rem;
  min-height: auto;
  background: transparent;
  color: var(--text-tertiary);
  border-radius: var(--radius-xs);
  border-left: 2px solid transparent;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.nav-sub-item:hover {
  background: var(--bg-hover);
  color: var(--text);
}

.nav-sub-item.active {
  background: var(--accent-soft);
  color: var(--accent);
  border-left-color: var(--accent);
}

.nav-sub-item-label {
  font-size: 11px;
  font-weight: 600;
  line-height: 1.35;
}

.nav-sub-item-desc {
  font-size: 10px;
  font-weight: 400;
  color: var(--text-tertiary);
  line-height: 1.35;
  padding-left: 0;
}

.nav-sub-item.active .nav-sub-item-desc {
  color: rgba(45, 212, 191, 0.55);
}

/* Content — 全宽铺满剩余视口，不居中限宽 */

.content {
  flex: 1;
  min-width: 0;
  width: 100%;
  max-width: none;
  margin: 0;
  padding: var(--space-6) var(--space-8) var(--space-10);
  background: var(--bg-canvas);
  overflow-x: auto;
}

/* Mobile */

.mobile-bar,
.nav-overlay {
  display: none;
}

@media (max-width: 1100px) {
  .content {
    padding: var(--space-6) var(--space-5) var(--space-8);
  }
}

@media (max-width: 900px) {
  .shell {
    flex-direction: column;
  }

  .mobile-bar {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--header-h);
    padding: 0 var(--space-4);
    background: var(--bg-sidebar);
    border-bottom: 1px solid var(--border-subtle);
    position: sticky;
    top: 0;
    z-index: var(--z-mobile-bar);
  }

  .mobile-menu-btn {
    min-height: 40px;
    min-width: 40px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: 1px solid var(--border-subtle);
    color: var(--text);
    border-radius: var(--radius-xs);
  }

  .mobile-brand {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
  }

  .mobile-logo {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background: var(--accent-soft);
    color: var(--accent);
    flex-shrink: 0;
  }

  .mobile-brand-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .mobile-brand-primary {
    font-weight: 600;
    font-size: 0.875rem;
    color: var(--text);
    line-height: 1.2;
  }

  .mobile-brand-sub {
    font-size: 0.6875rem;
    color: var(--text-dim);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mobile-status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-dim);
    flex-shrink: 0;
  }

  .mobile-status-dot.ok {
    background: var(--success);
  }

  .mobile-status-dot.err {
    background: var(--danger);
  }

  .nav-overlay {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(8px);
    z-index: var(--z-overlay);
  }

  .nav-aside {
    position: fixed;
    left: 0;
    top: 0;
    transform: translateX(-100%);
    transition: transform 0.3s var(--ease-out-expo);
    box-shadow: 0 0 48px rgba(0, 0, 0, 0.6);
    height: 100dvh;
  }

  .nav-aside.open {
    transform: translateX(0);
  }

  .nav-primary {
    width: 72px;
  }

  .nav-sub {
    width: min(220px, calc(100vw - 72px - 48px));
  }

  .nav-close {
    display: inline-flex;
    position: absolute;
    top: 0;
    right: 0;
    min-height: 32px;
    min-width: 32px;
    padding: 0;
    align-items: center;
    justify-content: center;
    background: transparent;
    color: var(--text-dim);
    border-radius: var(--radius-xs);
  }

  .nav-brand {
    flex-direction: row;
    align-items: center;
    padding: var(--space-3) var(--space-4);
    width: 100%;
  }

  .brand-text {
    text-align: left;
    flex: 1;
  }

  .content {
    padding: var(--space-5) var(--space-4) var(--space-8);
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
