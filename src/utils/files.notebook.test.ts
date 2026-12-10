import { describe, expect, it } from 'vitest'
import { isAllowedFileType } from './files'

describe('Sources notebook validation', () => {
  it.each(['', 'application/octet-stream', 'application/x-ipynb+json'])(
    'accepts a notebook when its MIME type is %s',
    (type) => {
      const notebook = new File(['{"cells":[],"nbformat":4}'], 'lab.ipynb', {
        type,
      })
      expect(isAllowedFileType(notebook)).toBe(true)
    }
  )

  it('preserves existing valid and invalid file choices', () => {
    expect(isAllowedFileType(new File(['note'], 'note.txt'))).toBe(true)
    expect(
      isAllowedFileType(
        new File(['<svg/>'], 'diagram.svg', { type: 'image/svg+xml' })
      )
    ).toBe(true)
    expect(
      isAllowedFileType(
        new File(['MZ'], 'payload.exe', { type: 'application/octet-stream' })
      )
    ).toBe(false)
  })
})
