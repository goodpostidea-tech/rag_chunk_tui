<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useWorkspace } from '@/composables/useWorkspace'

const { current, list, loading, fetchList, switchTo, create, remove } = useWorkspace()
const open = ref(false)
const creating = ref(false)
const newId = ref('')
const newName = ref('')
const confirmDelete = ref<string | null>(null)

onMounted(() => fetchList())

function toggle() {
  open.value = !open.value
  creating.value = false
  confirmDelete.value = null
}

function closeIfOutside(_e: FocusEvent) {
  const el = document.activeElement
  if (open.value && el && !el.closest('.ws-dropdown')) {
    open.value = false
  }
}

async function handleCreate() {
  const id = newId.value.trim() || newName.value.trim()
  if (!id || !newName.value.trim()) return
  await create(id, newName.value.trim())
  switchTo(id)
  newId.value = ''
  newName.value = ''
  creating.value = false
  open.value = false
}

async function handleDelete(id: string) {
  await remove(id)
  confirmDelete.value = null
}
</script>

<template>
  <div
    class="ws-switcher"
    :class="{ open }"
    @click.stop
    @focusout="closeIfOutside"
  >
    <button type="button" class="ws-trigger" @click="toggle" :title="current">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
      <span class="ws-trigger-label">{{ current }}</span>
      <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>

    <Transition name="dropdown">
      <div v-if="open" class="ws-dropdown" @click.stop>
        <div class="ws-dropdown-header">
          <span>工作空间</span>
          <button type="button" class="ws-add-btn" @click="creating = !creating; confirmDelete = null">
            {{ creating ? '取消' : '+ 新建' }}
          </button>
        </div>

        <!-- Create form -->
        <div v-if="creating" class="ws-create-form" @submit.prevent="handleCreate">
          <input
            v-model="newName"
            type="text"
            placeholder="名称（如：实验 A）"
            class="ws-input"
            autofocus
          />
          <button type="button" class="btn-primary btn-xs" :disabled="!newName.trim()" @click="handleCreate">
            创建
          </button>
        </div>

        <!-- List -->
        <ul class="ws-list">
          <li
            v-for="ws in list"
            :key="ws.id"
            class="ws-item"
            :class="{ active: current === ws.id }"
          >
            <button type="button" class="ws-item-btn" @click="switchTo(ws.id); open = false">
              <span class="ws-item-name">{{ ws.name }}</span>
              <span class="ws-item-id">{{ ws.id }}</span>
            </button>
            <button
              v-if="ws.id !== 'default'"
              type="button"
              class="ws-delete"
              title="删除"
              @click.stop="confirmDelete = confirmDelete === ws.id ? null : ws.id"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </button>
            <!-- Confirm delete -->
            <div v-if="confirmDelete === ws.id" class="ws-confirm-delete">
              <span>确认删除？</span>
              <button type="button" class="btn-danger btn-xs" @click.stop="handleDelete(ws.id)">删除</button>
              <button type="button" class="btn-ghost btn-xs" @click.stop="confirmDelete = null">取消</button>
            </div>
          </li>
          <li v-if="!list.length && !loading" class="ws-empty">
            仅 default 工作空间
          </li>
        </ul>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ws-switcher {
  position: relative;
}

.ws-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.6rem;
  background: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xs);
  color: var(--text-dim);
  font-size: 0.6875rem;
  font-family: var(--mono);
  cursor: pointer;
  transition: all 0.12s ease;
  white-space: nowrap;
}

.ws-trigger:hover {
  color: var(--accent);
  border-color: rgba(45, 212, 191, 0.3);
  background: var(--bg-panel);
}

.ws-trigger-label {
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ws-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  min-width: 200px;
  max-width: 280px;
  background: var(--bg-panel-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  z-index: 100;
  overflow: hidden;
}

.ws-dropdown-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0.7rem;
  font-size: 0.625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-dim);
  border-bottom: 1px solid var(--border-subtle);
}

.ws-add-btn {
  font-size: 0.625rem;
  font-weight: 500;
  color: var(--accent);
  background: transparent;
  padding: 0.15rem 0.4rem;
  border-radius: 3px;
  text-transform: none;
  letter-spacing: 0;
}

.ws-add-btn:hover {
  background: var(--accent-soft);
}

.ws-create-form {
  display: flex;
  gap: 0.35rem;
  padding: 0.5rem 0.7rem;
  border-bottom: 1px solid var(--border-subtle);
}

.ws-input {
  flex: 1;
  font-size: 0.75rem;
  min-height: 28px;
  padding: 0.2rem 0.5rem;
}

.ws-list {
  list-style: none;
  margin: 0;
  padding: 0.25rem 0;
  max-height: 220px;
  overflow-y: auto;
}

.ws-item {
  display: flex;
  align-items: center;
}

.ws-item-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  padding: 0.4rem 0.7rem;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.75rem;
  text-align: left;
  min-height: 40px;
  transition: background 0.1s;
}

.ws-item-btn:hover {
  background: var(--bg-hover);
}

.ws-item.active .ws-item-btn {
  background: var(--accent-soft);
  color: var(--accent);
}

.ws-item-name {
  font-weight: 500;
  font-size: 0.75rem;
}

.ws-item-id {
  font-size: 0.5625rem;
  font-family: var(--mono);
  color: var(--text-dim);
  opacity: 0.6;
}

.ws-item.active .ws-item-id {
  color: var(--accent);
  opacity: 0.7;
}

.ws-delete {
  padding: 0.3rem 0.5rem;
  background: transparent;
  color: var(--text-dim);
  opacity: 0;
  transition: opacity 0.1s;
}

.ws-item:hover .ws-delete {
  opacity: 0.5;
}

.ws-item:hover .ws-delete:hover {
  opacity: 1;
  color: var(--danger);
}

.ws-confirm-delete {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.7rem 0.4rem;
  font-size: 0.625rem;
  color: var(--danger);
}

.ws-empty {
  padding: 0.5rem 0.7rem;
  font-size: 0.6875rem;
  color: var(--text-dim);
  text-align: center;
}

/* Dropdown transition */
.dropdown-enter-active {
  transition: opacity 0.12s ease, transform 0.15s ease;
}

.dropdown-leave-active {
  transition: opacity 0.1s ease;
}

.dropdown-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}

.dropdown-leave-to {
  opacity: 0;
}

/* Utility btn sizes */
.btn-xs {
  font-size: 0.625rem;
  padding: 0.15rem 0.5rem;
  min-height: 24px;
}
</style>
