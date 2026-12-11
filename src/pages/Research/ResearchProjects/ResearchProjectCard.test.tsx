import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  ResearchProjectStatus,
  StandardsTemplate,
} from '@/utils/constants/research'
import type { ResearchProject } from '@/redux/types/research'
import ResearchProjectCard from './ResearchProjectCard'

const project: ResearchProject = {
  id: 1,
  title: 'Example project',
  question: 'What changed?',
  field: 'Engineering',
  kind: 'general',
  status: ResearchProjectStatus.ACTIVE,
  enabledTools: [],
  standardsTemplate: StandardsTemplate.CUSTOM,
  pendingReviewCount: 0,
  approvedCount: 0,
  sourceCount: 0,
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-08T12:00:00Z',
}
function render(changes: Partial<ResearchProject>) {
  return renderToStaticMarkup(
    <ResearchProjectCard
      project={{ ...project, ...changes }}
      onOpen={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
    />
  )
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-10T12:00:00Z'))
})
afterEach(() => vi.useRealTimers())

it('shows the most recent run even if a project was edited later', () => {
  expect(render({ lastRunAt: '2026-12-06T12:00:00Z' })).toContain(
    'Last run 4 days ago'
  )
})
it('shows creation time when the API knows there were no runs', () => {
  expect(render({ lastRunAt: null })).toContain('Created 9 days ago')
})
it('retains the GT Updated date with a backend that omits the field', () => {
  expect(render({})).toContain('Updated 2 days ago')
})
