import { useEffect, useState } from 'react'
import { z } from 'zod'

export const tutorialRoot = '/manual-assets/tutorials/current'

const text = z.string().trim().min(1)
const step = z
  .object({
    start: z.number().nonnegative(),
    end: z.number().positive(),
    title: text,
    text,
  })
  .refine(({ start, end }) => end > start)

const lesson = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/),
    title: text,
    topic: text,
    goal: text,
    check: text,
    task: text,
    prompts: z.array(text),
    narrated: z.boolean(),
    version: z.string().regex(/^[0-9a-f]{16}$/),
    seconds: z.number().positive(),
    steps: z.array(step).min(1),
  })
  .refine(({ steps, seconds }) =>
    steps.every(
      ({ start, end }, i) => start >= (steps[i - 1]?.end ?? 0) && end <= seconds
    )
  )

export type ManualLesson = z.infer<typeof lesson>

// This optional static document is served alongside the app, outside the account API.
export async function loadManualLessons(
  signal: AbortSignal
): Promise<ManualLesson[]> {
  try {
    const response = await fetch(tutorialRoot + '/lessons.json', { signal })
    if (!response.ok) return []
    const data: unknown = await response.json()
    if (!Array.isArray(data)) return []
    const seen = new Set<string>()
    return data.flatMap((entry: unknown) => {
      const result = lesson.safeParse(entry)
      if (!result.success || seen.has(result.data.id)) return []
      seen.add(result.data.id)
      return [result.data]
    })
  } catch {
    // Some installations return the app HTML for missing static files.
    return []
  }
}

export function useManualLessons() {
  const [lessons, setLessons] = useState<ManualLesson[] | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void loadManualLessons(controller.signal).then((data) => {
      if (!controller.signal.aborted) setLessons(data)
    })
    return () => controller.abort()
  }, [])
  return lessons
}
