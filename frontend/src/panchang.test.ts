import { expect, it } from 'vitest'
import { panchangDraft } from './panchang'

it('starts unpublished dates blank and preserves existing field text in order', () => {
  expect(panchangDraft(null)).toEqual({ text: '', align: 'left' })
  expect(panchangDraft({ fields: [
    { label: 'Day', value: 'Tuesday', align: 'right' },
    { label: 'Date', value: '2028-02-29', align: 'left' },
  ] })).toEqual({ text: 'Day\nTuesday\n\nDate\n2028-02-29', align: 'left' })
  expect(panchangDraft({ fields: [{ label: '', value: 'Custom\n\ntext', align: 'center' }] }))
    .toEqual({ text: 'Custom\n\ntext', align: 'center' })
})
