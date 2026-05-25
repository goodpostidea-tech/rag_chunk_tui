<script setup lang="ts">
import { ref, computed } from 'vue'
import AppShell from './components/layout/AppShell.vue'
import LabView from './views/LabView.vue'
import ParseLabView from './views/ParseLabView.vue'
import RetrievalLabView from './views/RetrievalLabView.vue'
import VstoreLabView from './views/VstoreLabView.vue'
import CorpusView from './views/CorpusView.vue'
import SettingsView from './views/SettingsView.vue'
import { parseNavRoute, buildNavRoute, type PrimaryNavId } from './config/navigation'

const route = ref('lab:compare')

const primary = computed(() => parseNavRoute(route.value).primary)
const sub = computed(() => parseNavRoute(route.value).sub)

function onNavigate(target: string) {
  route.value = target.includes(':') ? target : buildNavRoute(target as PrimaryNavId)
}

function pageComponent() {
  switch (primary.value) {
    case 'parse':
      return ParseLabView
    case 'lab':
      return LabView
    case 'retrieval':
      return RetrievalLabView
    case 'vstore':
      return VstoreLabView
    case 'corpus':
      return CorpusView
    case 'settings':
      return SettingsView
  }
}

const pageKey = computed(() => `${primary.value}:${sub.value}`)
</script>

<template>
  <AppShell :primary="primary" :sub="sub" @navigate="onNavigate">
    <Transition name="page" mode="out-in">
      <KeepAlive>
        <component
          :is="pageComponent()"
          :key="pageKey"
          :sub="sub"
          @navigate="onNavigate"
        />
      </KeepAlive>
    </Transition>
  </AppShell>
</template>

<style>
.page-enter-active {
  transition:
    opacity 0.25s ease,
    transform 0.3s cubic-bezier(0.19, 1, 0.22, 1);
}

.page-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.2s ease;
}

.page-enter-from {
  opacity: 0;
  transform: translateY(12px);
}

.page-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
