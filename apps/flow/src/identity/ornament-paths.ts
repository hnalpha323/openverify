/**
 * The line-work of the security-printing identity as SVG path data, from pure functions: guilloché
 * bands (interlaced sine strands, like the background print of a banknote or a passport page),
 * guilloché rosettes, and the decorative MRZ rule. Decoration only: nothing here carries data, and
 * every caller draws it `aria-hidden`.
 */

export interface GuillocheBandOptions {
  readonly width: number;
  readonly height: number;
  /** How many interlaced strands to draw. */
  readonly strands: number;
  /** The horizontal distance between two samples of a strand, in viewBox units. */
  readonly step?: number;
}

/** One decimal, without a trailing `.0`: compact markup, the same on every engine. */
function round(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

/**
 * Interlaced strands across a `width` by `height` box: each is the product of two sines (a slow
 * envelope and a faster carrier) plus a fine ripple, phase-shifted from its neighbours, so together
 * they weave the moiré of security printing. Every point stays inside the box.
 */
export function guillocheBand({ width, height, strands, step = 4 }: GuillocheBandOptions): string {
  if (width <= 0 || height <= 0 || strands <= 0) {
    return '';
  }
  const middle = height / 2;
  // The envelope and the ripple share the half height, with the strands' own offsets.
  const spread = height * 0.18;
  const amplitude = middle - spread - height * 0.06;
  const ripple = height * 0.05;
  const commands: string[] = [];
  for (let strand = 0; strand < strands; strand += 1) {
    const phase = (strand / strands) * Math.PI * 2;
    const offset = strands === 1 ? 0 : (strand / (strands - 1) - 0.5) * 2 * spread * 0.55;
    for (let x = 0; x <= width; x += step) {
      const t = x / width;
      const y =
        middle +
        offset +
        Math.sin(t * Math.PI * 2 * 2.2 + phase) *
          amplitude *
          Math.cos(t * Math.PI * 2 * 0.7 - phase * 0.6) +
        Math.sin(t * Math.PI * 2 * 7.5 + phase * 2) * ripple;
      const clamped = Math.min(height, Math.max(0, y));
      commands.push(`${x === 0 ? 'M' : 'L'}${round(x)} ${round(clamped)}`);
    }
    if (width % step !== 0) {
      commands.push(`L${round(width)} ${round(middle + offset)}`);
    }
  }
  return commands.join('');
}

export interface RosetteRing {
  /** How many phase-shifted copies of the ring are drawn. */
  readonly copies: number;
  /** The ring's lobes per turn. */
  readonly lobes?: number;
}

export interface GuillocheRosetteOptions {
  /** The outer radius; the rosette is centred on (0, 0). */
  readonly radius: number;
  /** From the outside in. */
  readonly rings: readonly RosetteRing[];
  /** Samples per ring. */
  readonly samples?: number;
}

/**
 * A guilloché rosette centred on (0, 0): concentric rings, each a lobed closed curve drawn several
 * times with a phase shift, so the copies cross into a lattice. Every point stays inside `radius`.
 */
export function guillocheRosette({
  radius,
  rings,
  samples = 240,
}: GuillocheRosetteOptions): string {
  const commands: string[] = [];
  rings.forEach((ring, index) => {
    const lobes = ring.lobes ?? 18 - index * 6;
    // Each ring sits inside the previous one: its mean radius shrinks, its amplitude with it.
    const outer = radius * (1 - index * 0.38);
    const amplitude = outer * 0.16;
    const mean = outer - amplitude * (1 + 1 / 3);
    for (let copy = 0; copy < ring.copies; copy += 1) {
      const phase = (copy / ring.copies) * ((Math.PI * 2) / lobes);
      for (let sample = 0; sample < samples; sample += 1) {
        const t = (sample / samples) * Math.PI * 2;
        const r =
          mean +
          amplitude * Math.cos(lobes * (t + phase)) +
          (amplitude / 3) * Math.sin(3 * lobes * t);
        commands.push(
          `${sample === 0 ? 'M' : 'L'}${round(r * Math.cos(t))} ${round(r * Math.sin(t))}`,
        );
      }
      commands.push('Z');
    }
  });
  return commands.join('');
}

/** The characters of one line of a TD3 machine-readable zone (a passport's). */
export const MRZ_LINE_LENGTH = 44;

/**
 * The page footer's MRZ rule: two lines in the machine-readable zone's alphabet, carrying no data
 * (the issuer code OVF, zero check digits and `<` filler only). Machine-readable zones are Latin and
 * left to right in every language, so the rule is too.
 */
export function mrzRule(): readonly [string, string] {
  const first = 'I<OVF'.padEnd(MRZ_LINE_LENGTH - 15, '<') + '0'.padEnd(15, '<');
  const second = '<<OPENVERIFY'.padStart(22, '<').padEnd(MRZ_LINE_LENGTH - 1, '<') + '0';
  return [first, second];
}
