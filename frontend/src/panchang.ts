import type { PanchangEntry, PanchangField } from './api/public'

export type PanchangDraft = { text: string; align: PanchangField['align'] }

export function panchangDraft(entry: PanchangEntry | null): PanchangDraft {
  return {
    text: entry?.fields.map(field => [field.label, field.value].filter(Boolean).join('\n')).join('\n\n') ?? '',
    align: entry?.fields.length === 1 ? entry.fields[0].align : 'left',
  }
}
