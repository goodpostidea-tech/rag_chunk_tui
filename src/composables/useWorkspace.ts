import { ref, computed } from 'vue'
import { api } from '@/api/client'
import { getWorkspace, setWorkspace, workspaceRef } from '@/api/workspaceState'

const _list = ref<Array<{ id: string; name: string }>>([])
const _loading = ref(false)

export function useWorkspace() {
  const current = computed(() => workspaceRef.value)
  const list = computed(() => _list.value)
  const loading = computed(() => _loading.value)

  async function fetchList() {
    _loading.value = true
    try {
      const data = await api.getWorkspaces()
      _list.value = data.workspaces ?? []
    } catch {
      // workspace support is optional
    } finally {
      _loading.value = false
    }
  }

  function switchTo(id: string) {
    setWorkspace(id)
  }

  async function create(id: string, name: string) {
    await api.createWorkspace({ id, name })
    await fetchList()
  }

  async function remove(id: string) {
    await api.deleteWorkspace(id)
    if (getWorkspace() === id) setWorkspace('default')
    await fetchList()
  }

  return { current, list, loading, fetchList, switchTo, create, remove }
}
