import { afterEach, expect, it, vi } from 'vitest'
import { loadManualLessons } from './manualLessons'

const sample = {
  id: 'workshop-note',
  topic: 'Sources and documents',
  title: 'Find the note',
  goal: 'Save the practice file.',
  check: 'You have a copy.',
  task: 'Save the file.',
  prompts: [],
  narrated: false,
  version: '0123456789abcdef',
  seconds: 4.5,
  steps: [
    { start: 0, end: 4.5, title: 'Save a copy', text: 'Choose Download.' },
  ],
}

afterEach(() => vi.unstubAllGlobals())

it('keeps valid lessons in order and rejects duplicate or unsafe media IDs', async () => {
  const second = { ...sample, id: 'upload' }
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json([
        sample,
        { ...sample, id: '../outside' },
        sample,
        { ...sample, id: 'bad', steps: [] },
        { ...sample, id: 'invalid', version: '?other' },
        { ...sample, id: 'overlap', steps: [...sample.steps, ...sample.steps] },
        { ...sample, id: 'short', seconds: 2 },
        second,
      ])
    )
  vi.stubGlobal('fetch', fetch)
  const { signal } = new AbortController()
  expect(await loadManualLessons(signal)).toEqual([sample, second])
  expect(fetch).toHaveBeenCalledWith(
    '/manual-assets/tutorials/current/lessons.json',
    { signal }
  )
})

it.each([
  new Response(null, { status: 404 }),
  new Response('<html></html>'),
  Response.json({}),
  Response.json([]),
])('leaves the guide unchanged without a usable catalog', async (response) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
  expect(await loadManualLessons(new AbortController().signal)).toEqual([])
})
