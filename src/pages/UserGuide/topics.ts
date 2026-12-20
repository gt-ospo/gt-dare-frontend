import {
  BookOpen,
  Compass,
  MessageSquare,
  Files,
  FileText,
  Bot,
  Workflow,
  Wallet,
  Settings,
  LifeBuoy,
  Network,
  ClipboardCheck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import manual from '../../../docs/gt-user-guide.md?raw'

export const MANUAL_GROUPS = [
  { id: 'start', label: '01 / Get oriented', title: 'Conversations & sources' },
  {
    id: 'build',
    label: '02 / Build on your work',
    title: 'Prompts, agents & workflows',
  },
  {
    id: 'manage',
    label: '03 / Manage your workspace',
    title: 'Usage & support',
  },
] as const
export type ManualGroupId = (typeof MANUAL_GROUPS)[number]['id']
export interface ManualTopic {
  id: string
  title: string
  summary: string
  icon: LucideIcon
  group?: ManualGroupId
  order: number
  markdown: string
}

const metadata: Record<string, { icon: LucideIcon; summary: string }> = {
  'Your first conversation': {
    icon: BookOpen,
    summary:
      'A short, practical walkthrough from the dashboard to your first response.',
  },
  'Find your way around': {
    icon: Compass,
    summary:
      'Know where to find tools, wallet controls, notifications and help.',
  },
  'Conversations and models': {
    icon: MessageSquare,
    summary:
      'Start a conversation, choose a model and continue the discussion.',
  },
  'Sources and documents': {
    icon: Files,
    summary:
      'Upload documents, choose processing options and use files in a conversation.',
  },
  'Reusable prompts': {
    icon: FileText,
    summary:
      'Save instructions, manage versions and understand the default prompt.',
  },
  Agents: {
    icon: Bot,
    summary:
      'Combine a prompt and language model in a reusable agent configuration.',
  },
  Workflows: {
    icon: Workflow,
    summary: 'Build, save and test a small workflow before expanding it.',
  },
  'Wallets and cost tracking': {
    icon: Wallet,
    summary: 'Review your selected wallet, credit and transaction history.',
  },
  'Settings and account controls': {
    icon: Settings,
    summary:
      'Adjust appearance and preferences, and review account data controls.',
  },
  'Troubleshooting and support': {
    icon: LifeBuoy,
    summary: 'Resolve model, credit, document and workflow problems.',
  },
}

const gtTopics: ManualTopic[] = manual
  .split(/^## /m)
  .slice(1)
  .flatMap((block) => {
    const newline = block.indexOf('\n')
    const title = block.slice(0, newline).trim()
    const details = metadata[title]
    if (!details) return []
    return [
      {
        id: title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        title,
        markdown: `# ${title}\n${block.slice(newline)}`,
        ...details,
      },
    ]
  })
  .map(
    (topic, index): ManualTopic => ({
      ...topic,
      order: index + 1,
      group:
        index > 0 && index < 4
          ? 'start'
          : index < 7 && index > 0
            ? 'build'
            : index >= 7
              ? 'manage'
              : undefined,
    })
  )

// GT's instructions remain authoritative for shared topics. CMU's new
// standalone topics are added without replacing the GT access/SPIN guidance.
const additionalTopics = import.meta.glob<string>(
  '../../../docs/user-guide/*.md',
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
)
const extraMetadata: Record<
  string,
  { icon: LucideIcon; group: ManualGroupId; order: number }
> = {
  projects: { icon: BookOpen, group: 'build', order: 6.5 },
  'knowledge-graphs': { icon: Network, group: 'start', order: 4.5 },
  assessments: { icon: ClipboardCheck, group: 'manage', order: 8.5 },
}
const extraTopics: ManualTopic[] = Object.entries(additionalTopics).flatMap(
  ([path, raw]) => {
    const id = path.slice(path.lastIndexOf('/') + 1, -'.md'.length)
    const details = extraMetadata[id]
    const header = raw.match(/^---\n([\s\S]*?)\n---\n/)
    const title = header?.[1].match(/^title:\s*(.+)$/m)?.[1]
    const summary = header?.[1].match(/^summary:\s*(.+)$/m)?.[1]
    if (!details || !header || !title || !summary) return []
    return [
      { id, title, summary, markdown: raw.slice(header[0].length), ...details },
    ]
  }
)

export const manualTopics = [...gtTopics, ...extraTopics].sort(
  (a, b) => a.order - b.order
)
