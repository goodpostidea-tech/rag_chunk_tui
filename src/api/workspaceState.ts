import { ref } from 'vue'

const _current = ref('default')

export function getWorkspace(): string {
  return _current.value
}

export function setWorkspace(id: string) {
  _current.value = id
}

export const workspaceRef = _current
