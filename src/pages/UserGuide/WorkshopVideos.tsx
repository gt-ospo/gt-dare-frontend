import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Volume2,
  Download,
  FileText,
  ChevronRight,
} from 'lucide-react'
import PublicLayout from '@/components/Auth/PublicLayout'
import {
  type ManualLesson,
  tutorialRoot,
  useManualLessons,
} from './manualLessons'

const time = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
const panel = 'rounded-2xl border border-border bg-card shadow-sm'
const linkStyle =
  'inline-flex min-h-10 items-center gap-2 font-semibold text-foreground underline-offset-4 hover:underline'

function Player({
  lesson,
  next,
}: {
  lesson: ManualLesson
  next?: ManualLesson
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  const [playingStep, setPlayingStep] = useState(0)
  const file = (ext: string) =>
    tutorialRoot + '/media/' + lesson.id + '.' + ext + '?v=' + lesson.version

  return (
    <div className='min-w-0 space-y-4'>
      <section className={panel + ' overflow-hidden'}>
        {failed ? (
          <p role='status' className='bg-muted p-6'>
            This video is unavailable. Follow the written steps below to
            complete this lesson.
          </p>
        ) : (
          <video
            ref={video}
            controls
            playsInline
            preload='metadata'
            className='aspect-video w-full bg-black'
            aria-label={lesson.title}
            poster={file('jpg')}
            src={file('mp4')}
            onError={() => setFailed(true)}
            onTimeUpdate={(event) => {
              const now = event.currentTarget.currentTime
              setPlayingStep(
                lesson.steps.findIndex(
                  (step) => step.start <= now && now < step.end
                )
              )
            }}
          >
            <track
              kind='captions'
              srcLang='en'
              label='English steps'
              src={file('en.vtt')}
            />
          </video>
        )}
        <div className='flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5'>
          <div className='sm:flex-1'>
            <h2 className='text-xl font-bold tracking-tight'>{lesson.title}</h2>
            <p className='mt-1 text-sm text-muted-foreground'>{lesson.goal}</p>
            <p className='mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-foreground'>
              {lesson.narrated ? (
                <>
                  <Volume2 size={15} aria-hidden='true' /> With narration
                </>
              ) : (
                'On-screen instructions'
              )}
            </p>
          </div>
          <Link
            to={next ? '?lesson=' + next.id : '.'}
            className='inline-flex min-h-11 items-center gap-2 rounded-lg bg-dare-gradient px-4 py-2 text-sm font-semibold text-white hover:opacity-90'
          >
            {next ? 'Next lesson' : 'Start again'}{' '}
            <ArrowRight size={16} aria-hidden='true' />
          </Link>
        </div>
      </section>
      <section className={panel + ' space-y-3 p-5 text-sm leading-relaxed'}>
        <h2 className='text-base font-bold'>Try it yourself</h2>
        <p>{lesson.task}</p>
        {lesson.prompts.map((prompt, i) => (
          <p
            key={i}
            className='rounded-lg border border-border bg-muted/50 px-4 py-3 select-all'
          >
            {prompt}
          </p>
        ))}
        <h3 className='border-t border-border pt-4 font-semibold'>
          Check your result
        </h3>
        <p>{lesson.check}</p>
      </section>
      <details className={panel + ' p-5'} open={failed}>
        <summary className='cursor-pointer font-semibold'>
          Written steps ({lesson.steps.length})
        </summary>
        <ol className='mt-3 divide-y divide-border text-sm'>
          {lesson.steps.map((step, i) => (
            <li key={step.start} className='flex items-start gap-3 py-3'>
              {!failed && (
                <button
                  type='button'
                  aria-label={
                    'Jump to ' +
                    step.title +
                    ' at ' +
                    time(Math.floor(step.start))
                  }
                  aria-current={i === playingStep ? 'step' : undefined}
                  onClick={() => {
                    if (video.current) {
                      video.current.currentTime = step.start
                      video.current.focus({ preventScroll: true })
                      video.current.scrollIntoView({ block: 'nearest' })
                    }
                  }}
                  className='rounded-md bg-muted px-2 py-1 font-semibold text-foreground tabular-nums hover:underline aria-[current=step]:bg-dare-gradient aria-[current=step]:text-white'
                >
                  {time(Math.floor(step.start))}
                </button>
              )}
              <div>
                <p className='font-semibold'>{step.title}</p>
                <p className='mt-1 text-muted-foreground'>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </div>
  )
}

function Series({ lessons }: { lessons: ManualLesson[] }) {
  const [params] = useSearchParams()
  const index = Math.max(
    0,
    lessons.findIndex((item) => item.id === params.get('lesson'))
  )
  const lesson = lessons[index]
  const heading = useRef<HTMLHeadingElement>(null)
  const active = useRef<HTMLAnchorElement>(null)
  const total = lessons.reduce((sum, item) => sum + item.seconds, 0)
  useEffect(() => {
    const row = active.current
    const list = row?.closest('ol')
    if (list && row)
      list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 2)
    heading.current?.scrollIntoView({ block: 'nearest' })
    heading.current?.focus({ preventScroll: true })
  }, [lesson.id])
  return (
    <>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h1
          ref={heading}
          tabIndex={-1}
          className='scroll-mt-20 text-2xl font-bold tracking-tight outline-none sm:text-4xl'
        >
          Plan a workshop with GT-DARE
        </h1>
        <div className='flex items-center gap-3'>
          <span
            aria-live='polite'
            className='rounded-full bg-muted px-3 py-1.5 text-sm font-semibold'
          >
            Lesson {index + 1} of {lessons.length}
          </span>
          <button
            type='button'
            className='text-sm font-semibold underline underline-offset-4 lg:hidden'
            onClick={() => active.current?.focus()}
          >
            All lessons
          </button>
        </div>
      </div>
      <p className='mt-2 text-muted-foreground'>
        Start with a short note. Finish with a workshop brief you can check and
        share.
      </p>
      <div className='mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,28%)]'>
        <Player key={lesson.id} lesson={lesson} next={lessons[index + 1]} />
        <div className='min-w-0 space-y-4'>
          <nav className={panel + ' p-2.5'} aria-label='Video lessons'>
            <div className='flex items-center justify-between px-2.5 py-3'>
              <h2 className='text-lg font-bold'>Lessons</h2>
              <span className='text-sm text-muted-foreground tabular-nums'>
                {lessons.length} clips · {time(Math.round(total))}
              </span>
            </div>
            <ol className='relative max-h-[34rem] space-y-1 overflow-y-auto'>
              {lessons.map((item, i) => (
                <li key={item.id}>
                  <Link
                    ref={i === index ? active : null}
                    to={'?lesson=' + item.id}
                    aria-current={i === index ? 'step' : undefined}
                    className='group flex min-h-12 items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-offset-[-2px] aria-[current=step]:bg-dare/10 aria-[current=step]:font-semibold aria-[current=step]:text-foreground'
                  >
                    <span className='grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-xs font-bold tabular-nums group-aria-[current=step]:bg-dare-gradient group-aria-[current=step]:text-white'>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className='flex-1'>{item.title}</span>
                    {item.narrated && (
                      <Volume2 size={15} aria-label='With narration' />
                    )}
                    <span className='text-xs tabular-nums'>
                      {time(Math.round(item.seconds))}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <section className={panel + ' grid p-5 text-sm'}>
            <h2 className='mb-1 text-base font-bold'>Practice files</h2>
            <a
              className={linkStyle}
              download
              href='/training-assets/workshop-note.txt'
            >
              <Download size={16} aria-hidden='true' /> Download the workshop
              note
            </a>
            <a
              className={linkStyle}
              target='_blank'
              rel='noopener noreferrer'
              href={tutorialRoot + '/sample-brief.pdf'}
            >
              <FileText size={16} aria-hidden='true' /> View the sample brief
              (PDF)
            </a>
          </section>
        </div>
      </div>
    </>
  )
}

export default function WorkshopVideos({
  inWorkspace = false,
}: {
  inWorkspace?: boolean
}) {
  const lessons = useManualLessons()
  const content = (
    <section className='mx-auto w-full max-w-[1440px] p-4 sm:p-6 lg:p-8'>
      <nav
        aria-label='Breadcrumb'
        className='mb-2 flex flex-wrap items-center gap-1 text-sm font-semibold text-foreground'
      >
        <Link
          to={inWorkspace ? '/help/user-guide' : '/training'}
          className='hover:underline'
        >
          {inWorkspace ? 'User Manual' : 'Start here'}
        </Link>
        <ChevronRight size={16} aria-hidden='true' /> Video tutorials
        <a
          className={
            linkStyle + ' ml-auto rounded-lg border border-border bg-card px-3'
          }
          download
          href='/training-assets/workshop-note.txt'
        >
          <Download size={15} aria-hidden='true' /> Practice note
        </a>
      </nav>
      {lessons === null ? (
        <p role='status'>Loading lessons…</p>
      ) : lessons.length ? (
        <Series lessons={lessons} />
      ) : (
        <p role='status'>
          Video tutorials are unavailable.{' '}
          <Link
            className={linkStyle}
            to={inWorkspace ? '/help/training' : '/training'}
          >
            Open the written lessons
          </Link>
        </p>
      )}
    </section>
  )
  return inWorkspace ? content : <PublicLayout wide>{content}</PublicLayout>
}
