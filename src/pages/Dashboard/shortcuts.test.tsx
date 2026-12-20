import { renderToStaticMarkup } from 'react-dom/server'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { StaticRouter } from 'react-router-dom/server'
import { describe, expect, it, vi } from 'vitest'
import Dashboard from './index'
import { useSourceLocation } from '@/hooks/useSourceLocation'
import { useSourceFiles } from '@/hooks/useSourceFiles'
import { initialState } from '@/redux/initialState/files'
import filesReducer, {
  resetSourceView,
  retainListedSelection,
  setMediaTypeFilter,
  setSearchQuery,
  setSelectedItems,
  setSelectedTags,
} from '@/redux/fileSlice'
import { searchFileContents } from '@/redux/asyncThunks/file'

vi.mock('@/redux/asyncThunks/billing', () => ({}))
vi.mock('@/redux/asyncThunks/user', () => ({}))

function render(
  page: React.ReactNode,
  url = '/dashboard',
  loading = false,
  enableRag = true
) {
  const state = {
    user: { loading, stats: {}, user: { id: 1, vectorDb: 'local' } },
    billing: { wallets: [], modelStats: [] },
    tags: { tags: [] },
    featureFlags: { flags: { enableRag } },
    files: {
      ...initialState,
      files: [[], [9], [8, 9]].map((tags, index) => ({
        tags,
        id: index,
        name: 'File ' + index,
        createdAt: '2026-12-19',
        vectorDbSource: 'local',
      })),
    },
  }
  const store = configureStore({ reducer: () => state })
  return renderToStaticMarkup(
    <Provider store={store}>
      <StaticRouter location={url}>{page}</StaticRouter>
    </Provider>
  )
}

function SourceNames() {
  const { location } = useSourceLocation()
  return (
    <>
      {useSourceFiles(location)
        .map((file) => file.name)
        .join(',')}
    </>
  )
}

describe('Dashboard shortcuts', () => {
  it('keeps links active at zero and exposes the three breakdowns as buttons', () => {
    const html = render(<Dashboard />)
    expect(html.match(/href="\/conversation"/g)).toHaveLength(3)
    for (const route of [
      '/templates/prompts',
      '/files?in=all',
      '/files?in=tagged',
      '/billing/',
    ]) {
      expect(html).toContain('href="' + route + '"')
    }
    expect(html.match(/View breakdown by model/g)).toHaveLength(3)
    expect(html.match(/aria-label="About /g)).toHaveLength(5)
    expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(8)
    expect(html).toContain('aria-label="About AI Messages"')
  })
  it('omits both Sources shortcuts while the backend disables Sources', () => {
    const html = render(<Dashboard />, '/dashboard', false, false)
    expect(html).not.toContain('href="/files?')
    expect(html).toContain('href="/billing/"')
    expect(html).toContain('href="/templates/prompts"')
  })
  it('does not expose actions until the counts are ready', () => {
    expect(render(<Dashboard />, '/dashboard', true)).not.toContain(
      'Open conversations'
    )
  })
  it('lists each tagged file once and leaves the all-sources view intact', () => {
    expect(render(<SourceNames />, '/files?in=tagged')).toBe('File 1,File 2')
    expect(render(<SourceNames />, '/files?in=all')).toBe(
      'File 0,File 1,File 2'
    )
  })

  it('clears hidden selections, filters and outstanding search on shortcut entry', () => {
    const store = configureStore({ reducer: filesReducer })
    store.dispatch(setMediaTypeFilter('audio'))
    store.dispatch(setSelectedTags([9]))
    store.dispatch(setSearchQuery('old'))
    store.dispatch(searchFileContents.pending('pending', 'old'))
    store.dispatch(setSelectedItems([3, 4]))
    store.dispatch(resetSourceView())
    store.dispatch(searchFileContents.fulfilled([], 'pending', 'old'))
    expect(store.getState()).toMatchObject({
      searchQuery: '',
      mediaTypeFilter: 'all',
      selectedTags: [],
      selectedItems: [],
      contentSearchStatus: 'idle',
      contentSearchRequestId: null,
    })
  })

  it('drops rows losing their final tag but keeps other pages selected', () => {
    const store = configureStore({ reducer: filesReducer })
    store.dispatch(setSelectedItems([1, 2, 8]))
    store.dispatch(retainListedSelection([2, 3, 4, 5, 6, 7, 8]))
    expect(store.getState().selectedItems).toEqual([2, 8])
    store.dispatch(retainListedSelection([]))
    expect(store.getState().selectedItems).toEqual([])
  })
})
