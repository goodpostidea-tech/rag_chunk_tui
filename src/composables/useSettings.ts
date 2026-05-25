import { ref } from 'vue'
import { api } from '@/api/client'
import type { SettingsResponse } from '@/types/settings'

const settingsCache = ref<SettingsResponse | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const saveMessage = ref<string | null>(null)

export function useSettings() {
  async function load() {
    loading.value = true
    error.value = null
    try {
      settingsCache.value = await api.getSettings()
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      loading.value = false
    }
  }

  async function save(values: Record<string, unknown>) {
    loading.value = true
    error.value = null
    saveMessage.value = null
    try {
      const res = await api.updateSettings(values)
      settingsCache.value = {
        ...settingsCache.value!,
        values: res.values,
        overlay_active: true,
      }
      saveMessage.value = res.message
      return true
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      return false
    } finally {
      loading.value = false
    }
  }

  async function reset() {
    loading.value = true
    error.value = null
    try {
      const res = await api.resetSettings()
      await load()
      saveMessage.value = '已恢复为 .env 默认配置'
      return res.values
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      return null
    } finally {
      loading.value = false
    }
  }

  return {
    settings: settingsCache,
    loading,
    error,
    saveMessage,
    load,
    save,
    reset,
  }
}
