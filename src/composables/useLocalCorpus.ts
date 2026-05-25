import { ref, watch } from 'vue'

const STORAGE_KEY = 'rag.localDir'

/** 本地语料目录，与分块实验台共用 */
export function useLocalCorpus() {
  const localDir = ref(localStorage.getItem(STORAGE_KEY) ?? '')

  watch(localDir, (v) => {
    if (v) localStorage.setItem(STORAGE_KEY, v)
    else localStorage.removeItem(STORAGE_KEY)
  })

  return { localDir }
}
