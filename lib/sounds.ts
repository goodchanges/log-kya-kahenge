// Short, locally synthesized plucks. The first user gesture creates the audio graph.
const cues = {
  spotted: [330, 494],
  rumour: [784, 988, 1175],
  win: [523, 659, 784, 1047],
};

export class WeddingSounds {
  private context?: AudioContext;

  toggle() {
    if (this.context) {
      this.close();
      return false;
    }
    this.context = new AudioContext();
    void this.context.resume();
    return true;
  }

  close() {
    void this.context?.close();
    this.context = undefined;
  }

  play(cue: keyof typeof cues) {
    const audio = this.context;
    if (!audio || document.hidden) return;
    const now = audio.currentTime;
    const win = cue === "win";
    // Let the last chord die away as Dadi offers the plate.
    cues[cue].forEach((frequency, index) => {
      const at = now + index * (win ? .14 : .075);
      const end = at + (win ? .82 : .17);
      const note = audio.createOscillator();
      const level = audio.createGain();
      note.type = cue === "spotted" ? "triangle" : "sine";
      note.frequency.value = frequency;
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(win ? .065 : .085, at + .011);
      level.gain.exponentialRampToValueAtTime(.0001, end);
      note.connect(level).connect(audio.destination);
      note.start(at);
      note.stop(end);
    });
  }
}
