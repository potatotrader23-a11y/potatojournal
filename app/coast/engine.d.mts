type Life = {
  ptr: { x: number; y: number } | null;
  road?: boolean;
  sign: string;
  city: {
    busy: number;
    lights: { x: number; w: number; a: number }[];
  } | null;
  /** Where the page's words are, so the airship stays clear of them. */
  words: { left: number; right: number; top: number; bottom: number }[];
  /** Keeps the airship away, for a page with text in the middle. */
  quiet?: boolean;
  cheer(x: number, y: number, size: 0 | 1 | 2): void;
  onGull: (() => void) | null;
  onSplash: (() => void) | null;
  size(width: number, height: number, sea: number, sunX: number): void;
  step(seconds: number): void;
  /** Settles what is shown, for a picture that does not move. */
  rest(): void;
  draw(
    context: CanvasRenderingContext2D,
    seconds: number,
    options: {
      night: number;
      wet: number;
      cloud: string;
      dt: number;
      storm: boolean;
      onBolt: () => void;
    },
  ): void;
};
export type CoastSoundCue =
  | 'tap'
  | 'go'
  | 'open'
  | 'shut'
  | 'win'
  | 'loss'
  | 'splash'
  | 'error'
  | 'undo'
  | 'milestone'
  | 'bell'
  | 'save'
  | 'tick'
  | 'thunder'
  | 'gull'
  | 'dive';
export function makeLife(): Life;
export function makeFx(): {
  busy(): number | boolean;
  play(
    kind: 'win' | 'loss' | 'splash' | 'tap' | 'undo' | 'milestone',
    x: number,
    y: number,
    label: string,
    width: number,
    height: number,
  ): void;
  step(
    context: CanvasRenderingContext2D,
    seconds: number,
    width: number,
    height: number,
  ): void;
};
export function makeSound(): {
  on: boolean;
  toggle(): boolean;
  play(cue: CoastSoundCue): void;
  mood(wet: number, speed: number): void;
  rest(hidden: boolean): void;
  stop(): void;
};
