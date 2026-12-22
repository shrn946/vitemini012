export async function wav(file: File) {
  try {
    if (file.size > 40000000) return;
    const ctx = new OfflineAudioContext(1, 1, 16000);
    const samples = (await ctx.decodeAudioData(await file.arrayBuffer())).getChannelData(0);
    if (samples.length > 1000000) return;
    const size = samples.length * 2,
      b = new DataView(new ArrayBuffer(44 + size));
    function str(i: number, t: string) {
      for (const c of t) b.setUint8(i++, c.charCodeAt(0));
    }
    str(0, 'RIFF');
    b.setUint32(4, size + 36, true);
    str(8, 'WAVEfmt ');
    b.setUint32(16, 16, true);
    b.setUint16(20, 1, true);
    b.setUint16(22, 1, true);
    b.setUint32(24, 16000, true);
    b.setUint32(28, 32000, true);
    b.setUint16(32, 2, true);
    b.setUint16(34, 16, true);
    str(36, 'data');
    b.setUint32(40, size, true);
    samples.forEach((v, i) => b.setInt16(44 + 2 * i, Math.min(1, Math.max(-1, v)) * 32767, true));
    let data = '';
    const bytes = new Uint8Array(b.buffer);
    for (let i = 0; i < bytes.length; i += 8192) data += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(data);
  } catch {
    return;
  }
}
