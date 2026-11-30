export type Line = { speaker?: string; text: string };
export type TextBook = { labels: Record<string, string>; speakers: Record<string, string>; dialogues: Record<string, Line[]> };
export class Dialogue {
  private lines: Line[] = [];
  private index = 0;
  private onRead?: () => void;
  get line(): Line | undefined { return this.lines[this.index]; }
  say(lines: Line[], onRead: () => void) { this.lines = lines; this.index = 0; this.onRead = onRead; }
  confirm() {
    if (!this.line || ++this.index < this.lines.length) return;
    const done = this.onRead;
    this.cancel();
    done?.();
  }
  cancel() { this.lines = []; this.index = 0; this.onRead = undefined; }
}
