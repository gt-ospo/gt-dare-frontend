/** Capture entries synchronously: browsers may clear a drop's data afterward. */
export const captureDroppedFolders = (transfer: DataTransfer) => {
  const items = Array.from(transfer.items || []).filter(
    (item) => item.kind === 'file'
  )
  const entries = items.map((item) => item.webkitGetAsEntry?.() ?? null)
  return {
    entries,
    files: Array.from(transfer.files || []),
  }
}

export const readDroppedFolders = async (
  captured: ReturnType<typeof captureDroppedFolders>
): Promise<{ files: File[]; folderName: string; fromDirectory: boolean }> => {
  const directories = captured.entries.filter((entry) => entry?.isDirectory)
  if (!directories.length)
    return { files: captured.files, folderName: '', fromDirectory: false }
  // Do not silently omit an unreadable item from a mixed drop.
  if (captured.entries.some((entry) => !entry)) {
    throw new Error('Could not read all dropped items.')
  }

  const files: File[] = []
  const visit = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) =>
        (entry as FileSystemFileEntry).file(resolve, reject)
      )
      files.push(file)
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      // Chromium returns directories in batches, not necessarily in one call.
      while (true) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
          reader.readEntries(resolve, reject)
        )
        if (!batch.length) break
        for (const child of batch) await visit(child)
      }
    } else {
      throw new Error('Could not read a dropped item.')
    }
  }
  for (const entry of captured.entries) {
    if (entry) await visit(entry)
  }
  return {
    files,
    folderName: captured.entries.length === 1 ? directories[0]?.name || '' : '',
    fromDirectory: true,
  }
}
