export interface SettingOption {
  value: string
  label: string
}

export interface SettingField {
  key: string
  label: string
  type: 'text' | 'number' | 'secret' | 'boolean' | 'select'
  placeholder?: string
  options?: SettingOption[]
  min?: number
  max?: number
  step?: number
  showWhen?: Record<string, string>
}

export interface SettingGroup {
  id: string
  title: string
  description: string
  fields: SettingField[]
}

export interface SettingsResponse {
  values: Record<string, unknown>
  overlay_active: boolean
  groups: SettingGroup[]
  summary: {
    llm: string
    embedding: string
    vector_store: string
    langsmith: boolean
    langfuse: boolean
  }
}

export interface TestConnectionResult {
  ok: boolean
  message: string
}
