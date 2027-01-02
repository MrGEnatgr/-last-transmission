export function readWavDurationMs(buffer: Buffer): number | null {
  if (buffer.length < 12 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }

  let offset = 12;
  let byteRate = 0;
  let sampleRate = 0;
  let blockAlign = 0;
  let dataSize = 0;
  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (chunkId === 'fmt ' && chunkSize >= 16 && body + 16 <= buffer.length) {
      const audioFormat = buffer.readUInt16LE(body);
      const channels = buffer.readUInt16LE(body + 2);
      sampleRate = buffer.readUInt32LE(body + 4);
      byteRate = buffer.readUInt32LE(body + 8);
      blockAlign = buffer.readUInt16LE(body + 12);
      const bitsPerSample = buffer.readUInt16LE(body + 14);
      if (audioFormat === 0xfffe && chunkSize >= 40 && body + 40 <= buffer.length) {
        if (buffer.readUInt16LE(body + 24) < 22) return null;
      }
      if (channels <= 0 || sampleRate <= 0 || bitsPerSample <= 0 || blockAlign <= 0) return null;
      if (blockAlign !== channels * (bitsPerSample / 8)) return null;
      if (byteRate !== sampleRate * blockAlign) return null;
    }
    if (chunkId === 'data') {
      dataSize = chunkSize;
      if (body + dataSize > buffer.length) return null;
      break;
    }
    offset = body + chunkSize + (chunkSize % 2);
  }

  if (byteRate <= 0 || dataSize <= 0 || dataSize % blockAlign !== 0) return null;
  return Math.round((dataSize / byteRate) * 1000);
}
