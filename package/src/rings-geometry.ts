import { rem } from '@mantine/core';

/** The part of a ring its geometry depends on */
interface RingThickness {
  thickness?: number;
}

export interface RingsDimensions {
  size: number;
  thickness: number;
  gap: number;
}

/** What comes before a ring, besides the gaps: its own thicknesses, and how many shared ones */
function getThicknessBefore(rings: RingThickness[], index: number) {
  const own = rings.slice(0, index).flatMap((ring) => ring.thickness ?? []);
  return { fixed: own.reduce((sum, value) => sum + value, 0), shared: index - own.length };
}

/**
 * Where a ring is and how thick, in pixels at a theme scale of 1. Each ring starts where the one
 * before it ends, plus the gap. The thickness limit and the radius are those of Mantine's
 * `RingProgress`, which draws the circle: a quarter of its size at most, and 5% of air per side.
 */
export function getRingGeometry(
  rings: RingThickness[],
  index: number,
  { size, thickness, gap }: RingsDimensions
) {
  const { fixed, shared } = getThicknessBefore(rings, index);
  const offset = fixed + shared * thickness + index * gap;
  const ringSize = size - offset * 2;
  const ringThickness = Math.min(rings[index].thickness ?? thickness, ringSize / 4);
  return {
    offset,
    size: ringSize,
    thickness: ringThickness,
    radius: ringSize * 0.45 - ringThickness,
  };
}

/**
 * The same geometry as CSS expressions without a unit, for dimensions that change with the
 * breakpoint: `--rings-size`, `--rings-thickness` and `--rings-gap` hold the current ones, so the
 * browser draws every breakpoint with no render and no script.
 */
export function getRingExpressions(rings: RingThickness[], index: number) {
  const { fixed, shared } = getThicknessBefore(rings, index);
  const offset = `(${fixed} + ${shared} * var(--rings-thickness) + ${index} * var(--rings-gap))`;
  const size = `(var(--rings-size) - 2 * ${offset})`;
  const thickness = `min(${rings[index].thickness ?? 'var(--rings-thickness)'}, ${size} / 4)`;
  return { offset, size, thickness, radius: `(${size} * 0.45 - ${thickness})` };
}

/** A length for a style: rem that follow `theme.scale`, as Mantine writes every number */
export function toLength(value: number | string) {
  return typeof value === 'number'
    ? rem(value)
    : `calc(${value} * 0.0625rem * var(--mantine-scale))`;
}
