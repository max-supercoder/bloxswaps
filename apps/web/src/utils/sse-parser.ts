// SSE terminates lines with CRLF, LF or CR, and separates records with a blank line
const RECORD_BOUNDARY = /\r\n\r\n|\n\n|\r\r/;
const LINE_BREAK = /\r\n|\n|\r/;

export interface SseRecord {
  event?: string;
  data: string;
}

/**
 * Bytes in, whole records out. A chunk off the wire carries no record boundaries — one record can
 * arrive split across three chunks, or three records in one — so the parser holds the partial tail
 * between calls. Stateful, therefore one per connection attempt.
 */
export function createSseParser() {
  const decoder = new TextDecoder();
  let buffer = "";

  return (chunk: Uint8Array): SseRecord[] => {
    // A multi-byte character can straddle a chunk, so incomplete bytes are held, not guessed at
    buffer += decoder.decode(chunk, { stream: true });
    const records: SseRecord[] = [];

    let boundary = RECORD_BOUNDARY.exec(buffer);
    while (boundary) {
      records.push(parseRecord(buffer.slice(0, boundary.index)));
      buffer = buffer.slice(boundary.index + boundary[0].length);
      boundary = RECORD_BOUNDARY.exec(buffer);
    }

    return records;
  };
}

// "id:", "retry:" and ":" comment lines are dropped — nothing downstream consumes them.
function parseRecord(record: string): SseRecord {
  let event: string | undefined;
  const data: string[] = [];

  for (const line of record.split(LINE_BREAK)) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).trim());
  }

  return { event, data: data.join("\n") };
}
