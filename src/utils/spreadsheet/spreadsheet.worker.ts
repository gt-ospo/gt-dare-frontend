import { parseSpreadsheet } from './parse'
import type {
  SpreadsheetParseRequest,
  SpreadsheetParseResult,
} from './protocol'

self.onmessage = (event: MessageEvent<SpreadsheetParseRequest>) => {
  let result: SpreadsheetParseResult
  try {
    result = {
      ok: true,
      sheets: parseSpreadsheet(event.data.buffer, event.data.format),
    }
  } catch (error) {
    result = {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not read file',
    }
  }
  self.postMessage(result)
}
