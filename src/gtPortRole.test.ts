import { afterEach, expect, it, vi } from 'vitest'

const production = 'https://gt-dare.pace.gatech.edu:8080'
const development = 'https://gt-dare.pace.gatech.edu:5173'
const mount = vi.fn(() => ({}))

afterEach(() => {
  mount.mockClear()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function start(origin: string, role: string | undefined, storage: object) {
  vi.resetModules()
  vi.doMock('./main.tsx', mount)
  vi.stubEnv('VITE_GT_PORT_ROLE', role)
  vi.stubGlobal('window', { location: { origin }, localStorage: storage })
  return import('./start')
}

it.each([
  [production, 'production'],
  [development, 'development'],
])('clears only legacy credentials once at %s', async (origin, role) => {
  const values = new Map([
    ['token', 'old'],
    ['refreshToken', 'old'],
    ['refresh_token', 'old'],
    ['draft', 'keep'],
    ['dare-theme', 'keep'],
  ])
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  }
  await start(origin, role, storage)
  expect(mount).toHaveBeenCalledOnce()
  expect(Object.fromEntries(values)).toEqual({
    draft: 'keep',
    'dare-theme': 'keep',
    'gt-dare:port-role:v1': role,
  })
  storage.setItem('token', 'fresh')
  storage.setItem('refreshToken', 'fresh')
  await start(origin, role, storage)
  expect(values.get('token')).toBe('fresh')
  expect(values.get('refreshToken')).toBe('fresh')
})

it.each([
  [production, undefined],
  [development, 'other'],
  [production, 'development'],
  [development, 'production'],
  ['http://gt-dare.pace.gatech.edu:8080', 'production'],
  ['https://gt-dare.pace.gatech.edu:5174', 'development'],
  ['https://localhost:5173', 'development'],
])('leaves storage untouched at %s with role %s', async (origin, role) => {
  const getItem = vi.fn()
  await start(origin, role, { getItem })
  expect(getItem).not.toHaveBeenCalled()
})

it.each(['getItem', 'removeItem', 'setItem'])(
  'stops startup and explains how to retry if %s fails',
  async (method) => {
    const root = { textContent: '' }
    vi.stubGlobal('document', { getElementById: () => root })
    const storage = {
      getItem: vi.fn(),
      removeItem: vi.fn(),
      setItem: vi.fn(),
      [method]: vi.fn(() => {
        throw new Error('storage blocked')
      }),
    }
    await expect(start(production, 'production', storage)).rejects.toThrow(
      'Allow site storage'
    )
    expect(root.textContent).toContain('reload to sign in')
    expect(mount).not.toHaveBeenCalled()
    if (method !== 'setItem') expect(storage.setItem).not.toHaveBeenCalled()
  }
)
