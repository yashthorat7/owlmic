let context: AudioContext | null = null

function note(ctx: AudioContext, at: number, length: number, pitch: number) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(0.22, at + 0.05)
  gain.gain.setValueAtTime(0.2, at + length * 0.6)
  gain.gain.exponentialRampToValueAtTime(0.0008, at + length)
  gain.connect(ctx.destination)
  for (const [multiple, level] of [
    [1, 1],
    [2, 0.12],
    [3, 0.04],
  ]) {
    const tone = ctx.createOscillator()
    const part = ctx.createGain()
    part.gain.value = level
    tone.frequency.setValueAtTime(pitch * multiple * 0.94, at)
    tone.frequency.linearRampToValueAtTime(pitch * multiple, at + 0.07)
    tone.frequency.linearRampToValueAtTime(pitch * multiple * 0.9, at + length)
    tone.connect(part).connect(gain)
    tone.start(at)
    tone.stop(at + length + 0.02)
  }
}

/** Hoo, hoo-hoo. Only ever called from a click. */
export function hoot() {
  context ??= new AudioContext()
  void context.resume()
  const at = context.currentTime + 0.04
  note(context, at, 0.42, 330)
  note(context, at + 0.62, 0.17, 330)
  note(context, at + 0.84, 0.62, 318)
}
