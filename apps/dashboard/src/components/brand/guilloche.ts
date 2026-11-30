/**
 * Guilloché line-work for the console's security-printing look: the path data of fine interlaced
 * curves, as a band (the header, a case file's head) or a rosette (the brand mark, the sign-in
 * card). Pure and deterministic, so the server and the client render the same markup. Decorative
 * only: the components that draw it (`guilloche-art.tsx`) hide it from assistive tech.
 */

const round = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
};

const point = (x: number, y: number) => `${String(round(x))} ${String(round(y))}`;

export interface BandOptions {
  readonly width: number;
  readonly height: number;
  /** How many curves are interlaced. */
  readonly lines: number;
  /** Samples per curve, rounded up to an even number so the middle of the band is a sample. */
  readonly samples?: number;
}

/**
 * Interlaced curves across a `width` × `height` box, one open path per line. Each curve is an even
 * function about the middle of the band, so the band reads the same in a right-to-left page.
 * @throws {RangeError} for an empty box or no line.
 */
export function guillocheBand({ width, height, lines, samples = 96 }: BandOptions): string[] {
  if (!(width > 0 && height > 0 && lines >= 1 && samples >= 2)) {
    throw new RangeError('A guilloché band needs a positive size and at least one line');
  }
  const steps = samples % 2 === 0 ? samples : samples + 1;
  const amplitude = height * 0.3;
  return Array.from({ length: lines }, (_, line) => {
    const share = lines === 1 ? 0.5 : line / (lines - 1);
    const base = height * (0.32 + 0.36 * share);
    const fast = 3 + line * 0.35;
    const slow = 1.1 + share * 0.6;
    const points = Array.from({ length: steps + 1 }, (__, step) => {
      // u runs from -1 to 1 across the band, and every term below is even in u.
      const u = (step / steps) * 2 - 1;
      const swell = 0.45 + 0.55 * u * u;
      const y =
        base + amplitude * swell * Math.cos(Math.PI * fast * u) * Math.cos(Math.PI * slow * u);
      return point((width * step) / steps, Math.min(height, Math.max(0, y)));
    });
    return `M${points.join('L')}`;
  });
}

export interface RosetteOptions {
  /** The square box's side. */
  readonly size: number;
  /** How many loops are drawn, each turned a little from the last. */
  readonly loops: number;
  /** Samples per loop. */
  readonly samples?: number;
}

/**
 * Closed seven-lobed loops centred in a `size` × `size` box, one path per loop.
 * @throws {RangeError} for an empty box or no loop.
 */
export function rosette({ size, loops, samples = 180 }: RosetteOptions): string[] {
  if (!(size > 0 && loops >= 1 && samples >= 3)) {
    throw new RangeError('A rosette needs a positive size and at least one loop');
  }
  const centre = size / 2;
  const radius = size / 2 - Math.min(1, size / 8);
  return Array.from({ length: loops }, (_, loop) => {
    const phase = ((loop / loops) * Math.PI * 2) / 7;
    const points = Array.from({ length: samples }, (__, step) => {
      const t = (step / samples) * Math.PI * 2;
      const r = radius * (0.6 + 0.4 * Math.cos(7 * t + phase));
      return point(centre + r * Math.cos(t + phase), centre + r * Math.sin(t + phase));
    });
    return `M${points.join('L')}Z`;
  });
}
