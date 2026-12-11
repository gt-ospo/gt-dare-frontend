"use client"

import { useEffect } from 'react'

const destinations = {
  serialization: '/docs/reference/serialization/',
  'socketio-events': '/docs/reference/socketio-events/',
} as const

const oldAnchors: Record<keyof typeof destinations, readonly string[]> = {
  "serialization": [
    "automatic-conversion",
    "excluded-keys",
    "socketio-events",
    "frontend-conventions",
    "common-pitfalls"
  ],
  "socketio-events": [
    "authentication",
    "chat-namespace",
    "client--server-events",
    "subscribe_conversation",
    "unsubscribe_conversation",
    "send_message",
    "send_voice_message",
    "edit_message",
    "regenerate_response",
    "continue_artifact",
    "pause_artifact",
    "server--client-events",
    "message-type-conversation_history",
    "message-type-message",
    "message-type-ai_stream",
    "message-type-artifact_init",
    "message-type-artifact_stream",
    "message-type-artifact_pause",
    "message-type-artifact_complete",
    "message-type-voice_processing",
    "message-type-voice_transcription",
    "message-type-conversation_title",
    "message-type-edit_message",
    "message-type-progress_stream--progress_complete--progress_error",
    "message-type-error",
    "workflow-namespace",
    "client--server-events-1",
    "subscribe_workflow",
    "subscribe_workflow_run",
    "unsubscribe_workflow_run",
    "start_execution",
    "execute_single_step",
    "submit_validation",
    "start_batch_execution",
    "server--client-events-1",
    "workflow_event-type-step_started",
    "workflow_event-type-step_streaming",
    "workflow_event-type-step_completed",
    "workflow_event-type-step_error",
    "workflow_event-type-execution_complete",
    "workflow_event-type-validation_required",
    "workflow_event-type-batch_started",
    "workflow_event-type-batch_progress",
    "workflow_event-type-batch_complete",
    "workflow_status",
    "shared-data-types",
    "snippet",
    "websearchsource",
    "nodestate",
    "implementation-notes"
  ]
}

/** Preserve only known old fragments; leave unknown locations on a safe fallback. */
export function LegacyDocRoute({ page }: { page: keyof typeof destinations }) {
  const target = Object.hasOwn(destinations, page) ? destinations[page] : null
  useEffect(() => {
    if (!target) return
    let fragment: string
    try {
      fragment = decodeURIComponent(window.location.hash.slice(1))
    } catch {
      return
    }
    if (fragment && !oldAnchors[page].includes(fragment)) return
    // Keep the original encoding; the browser resolves the fragment on arrival.
    window.location.replace(target + window.location.search + window.location.hash)
  }, [page, target])
  if (!target) return <p role="status">This legacy documentation link is unavailable.</p>
  const label = page === 'serialization' ? 'serialization reference' : 'Socket.IO reference'
  return (
    <p role="status">
      This page moved. <a href={target}>Open the current {label}</a>.
      If a section link did not move automatically, use the page’s section list.
    </p>
  )
}
