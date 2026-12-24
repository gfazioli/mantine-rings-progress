import {
  alpha,
  Box,
  BoxProps,
  ColorSwatch,
  ElementProps,
  Factory,
  factory,
  filterProps,
  getBaseValue,
  getSortedBreakpoints,
  Group,
  InlineStyles,
  keys,
  parseThemeColor,
  RingProgress,
  Stack,
  StylesApiProps,
  Text,
  Tooltip,
  useMantineTheme,
  useProps,
  useRandomClassName,
  useStyles,
  type MantineColor,
  type RingProgressProps,
  type StyleProp,
  type TooltipFloatingProps,
} from '@mantine/core';
import { clamp, useReducedMotion } from '@mantine/hooks';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getRingExpressions,
  getRingGeometry,
  toLength,
  type RingsDimensions,
} from './rings-geometry';
import classes from './RingsProgress.module.css';

export type RingProgressSection = RingProgressProps['sections'][number];

export interface RingsProgressRing {
  /**
   * Ring value (0-100). Past 100 the ring is drawn full, and the number still shows in its label
   * and in its accessible name.
   */
  value: number;

  /** Ring color, key of theme.colors or CSS color value */
  color: MantineColor;

  /** Tooltip content displayed when withTooltip is enabled */
  tooltip?: React.ReactNode;

  /** Override thickness for this specific ring */
  thickness?: number;

  /** Override roundCaps for this specific ring */
  roundCaps?: boolean;

  /** Glow intensity (blur radius in px) for this ring, overrides global glow */
  glowIntensity?: number;

  /** Glow color for this ring, defaults to ring color */
  glowColor?: MantineColor;

  /** Override rootColor for this specific ring (defaults to alpha of ring color) */
  rootColor?: MantineColor;

  /** Accessible label for this ring, defaults to "Ring {index}: {value}%" */
  ariaLabel?: string;

  /**
   * Two-stop linear gradient applied to this ring's stroke. Overrides `color`.
   * `deg` follows the CSS convention (0° = bottom→top, 90° = left→right,
   * 180° = top→bottom). Default 0°.
   */
  gradient?: { from: MantineColor; to: MantineColor; deg?: number };

  /** Show a value label positioned at the endpoint of this ring's arc. Overrides the global `showValues`. */
  showValue?: boolean;

  /** Custom formatter for this ring's value label. Receives the numeric value, returns the displayed string. Falls back to the global `formatValue`. */
  formatValue?: (value: number) => string;

  /** Called when the ring is clicked. The ring becomes keyboard-focusable (Enter/Space activates it) and the cursor switches to pointer. */
  onClick?: (ring: RingsProgressRing, index: number) => void;

  /** Called on pointer enter and leave. Receives `hovered` so consumers can react to both edges of the hover. */
  onHover?: (ring: RingsProgressRing, index: number, hovered: boolean) => void;
}

export type RingsProgressStylesNames = 'root' | 'ring' | 'label' | 'valueLabel';

export type RingsProgressCssVariables = {
  root: '--rp-transition-duration' | '--rings-size' | '--rings-thickness' | '--rings-gap';
};

export interface RingsProgressProps
  extends BoxProps, StylesApiProps<RingsProgressFactory>, ElementProps<'div'> {
  /** List of rings to display as concentric circles */
  rings: RingsProgressRing[];

  /** Gap between rings, a number or a responsive object such as `{ base: 4, md: 8 }`, default: 8 */
  gap?: StyleProp<number>;

  /** Alpha for root color derived from ring color, default: 0.15 */
  rootColorAlpha?: number;

  /** Width and height of the outermost ring, a number or a responsive object such as `{ base: 120, md: 200 }`, default: 120 */
  size?: StyleProp<number>;

  /** Ring thickness, a number or a responsive object such as `{ base: 6, md: 10 }`, default: 12 */
  thickness?: StyleProp<number>;

  /** Rounded line caps, default: true */
  roundCaps?: boolean;

  /** Label displayed in the center of the rings */
  label?: React.ReactNode;

  /** Enable entrance animation (mount from 0 to target), default: false */
  animate?: boolean;

  /**
   * Smoothly animate value changes after the entrance animation has completed.
   * Reuses `transitionDuration` for the duration (or 500 ms when `transitionDuration`
   * is 0). Respects `prefers-reduced-motion`.
   * @default false
   */
  animateValueChanges?: boolean;

  /** Transition duration in ms for entrance animation and value changes, default: 0 (1000 for the entrance when `animate` is set) */
  transitionDuration?: number;

  /** Delay between each ring's entrance animation in ms, default: 0 (simultaneous) */
  staggerDelay?: number;

  /** Default Tooltip.Floating props applied to all ring tooltips */
  tooltipProps?: Omit<TooltipFloatingProps, 'label' | 'children'>;

  /** Enable glow effect. true = default 6px blur, number = custom blur radius in px. Default: false */
  glow?: boolean | number;

  /** Trigger a pulse animation when a ring reaches 100%, default: false */
  pulseOnComplete?: boolean;

  /** Start angle in degrees (0 = 12 o'clock position), default: 0 */
  startAngle?: number;

  /** Ring fill direction, default: 'clockwise' */
  direction?: 'clockwise' | 'counterclockwise';

  /** Callback fired when a ring value reaches 100% */
  onRingComplete?: (index: number, ring: RingsProgressRing) => void;

  /** Show a unified tooltip with all rings info on hover, default: false */
  withTooltip?: boolean;

  /** Show a value label at the endpoint of every ring's arc. Each ring can override with `showValue`. */
  showValues?: boolean;

  /** Default formatter for value labels. Each ring can override with its own `formatValue`. Defaults to `${Math.round(value)}%`. */
  formatValue?: (value: number) => string;
}

export type RingsProgressFactory = Factory<{
  props: RingsProgressProps;
  ref: HTMLDivElement;
  stylesNames: RingsProgressStylesNames;
  vars: RingsProgressCssVariables;
}>;

const DEFAULT_DIMENSIONS: RingsDimensions = { size: 120, thickness: 12, gap: 8 };

const defaultProps: Partial<RingsProgressProps> = {
  ...DEFAULT_DIMENSIONS,
  animate: false,
  animateValueChanges: false,
  roundCaps: true,
  showValues: false,
  transitionDuration: 0,
  rootColorAlpha: 0.15,
  staggerDelay: 0,
  glow: false,
  pulseOnComplete: false,
  startAngle: 0,
  direction: 'clockwise',
  withTooltip: false,
};

type ResponsiveDimensions = Record<keyof RingsDimensions, StyleProp<number>>;

/** The dimensions below the first breakpoint: each its own value, its `base`, or the default */
function getBaseDimensions({ size, thickness, gap }: ResponsiveDimensions): RingsDimensions {
  return {
    size: getBaseValue(size) ?? DEFAULT_DIMENSIONS.size,
    thickness: getBaseValue(thickness) ?? DEFAULT_DIMENSIONS.thickness,
    gap: getBaseValue(gap) ?? DEFAULT_DIMENSIONS.gap,
  };
}

const toVariables = ({ size, thickness, gap }: Partial<RingsDimensions>) =>
  filterProps({
    '--rings-size': size,
    '--rings-thickness': thickness,
    '--rings-gap': gap,
  }) as React.CSSProperties;

/** The three dimensions as CSS variables, with a media query per breakpoint in use */
function RingsProgressMediaVariables({
  dimensions,
  selector,
}: {
  dimensions: ResponsiveDimensions;
  selector: string;
}) {
  const theme = useMantineTheme();
  const at = (value: StyleProp<number>, breakpoint: string) =>
    typeof value === 'object' ? (value as Record<string, number>)[breakpoint] : undefined;

  const media = getSortedBreakpoints(keys(theme.breakpoints), theme.breakpoints)
    .map(({ value: breakpoint }) => ({
      query: `(min-width: ${theme.breakpoints[breakpoint as keyof typeof theme.breakpoints]})`,
      styles: toVariables({
        size: at(dimensions.size, breakpoint),
        thickness: at(dimensions.thickness, breakpoint),
        gap: at(dimensions.gap, breakpoint),
      }),
    }))
    .filter(({ styles }) => keys(styles).length > 0);

  return (
    <InlineStyles
      styles={toVariables(getBaseDimensions(dimensions))}
      media={media}
      selector={selector}
    />
  );
}

export const RingsProgress = factory<RingsProgressFactory>((_props) => {
  const theme = useMantineTheme();
  const reduceMotion = useReducedMotion();

  const props = useProps('RingsProgress', defaultProps, _props);

  const {
    rings,
    size,
    thickness,
    gap,
    rootColorAlpha,
    label,
    animate,
    animateValueChanges,
    transitionDuration,
    roundCaps,
    staggerDelay,
    tooltipProps: globalTooltipProps,
    glow,
    pulseOnComplete,
    startAngle,
    direction,
    onRingComplete,
    withTooltip,
    showValues,
    formatValue,
    classNames,
    styles,
    unstyled,
    vars,
    className,
    style,
    ...others
  } = props;

  // Stable per-instance prefix for gradient element IDs. Generated once per mount;
  // safe to embed in `id` attributes and `url(#...)` references.
  const [instanceId] = useState(() => Math.random().toString(36).slice(2, 9));

  // Mirror the rings array into a ref so effects can access the latest items without
  // listing the unstable `rings` reference in their dependency arrays. The ref is
  // refreshed on every render, which is cheap and side-effect-free.
  const ringsRef = useRef(rings);
  ringsRef.current = rings;
  const ringCount = rings.length;

  // Staggered entrance animation state
  const [mountedRings, setMountedRings] = useState<boolean[]>(() =>
    rings.map(() => !animate || reduceMotion)
  );
  // The entrance has a duration of its own (1000 ms when transitionDuration is not set), which has
  // to outlast the render that gives the last ring its value: that is when its growth starts.
  const [isEntering, setIsEntering] = useState(Boolean(animate));
  const entranceDuration = transitionDuration || 1000;
  const entranceDurationRef = useRef(entranceDuration);
  entranceDurationRef.current = entranceDuration;
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const cleanupTimeouts = useCallback(() => {
    timeoutsRef.current.forEach(clearTimeout);
    timeoutsRef.current = [];
  }, []);

  useEffect(() => {
    if (!animate || reduceMotion) {
      setMountedRings(Array.from({ length: ringCount }, () => true));
      setIsEntering(false);
      return;
    }

    // Reset all rings to unmounted
    setMountedRings(Array.from({ length: ringCount }, () => false));
    setIsEntering(true);
    cleanupTimeouts();

    const lastStart = Math.max(0, ringCount - 1) * (staggerDelay ?? 0);
    timeoutsRef.current.push(
      setTimeout(() => setIsEntering(false), lastStart + entranceDurationRef.current + 100)
    );

    if (staggerDelay && staggerDelay > 0) {
      // Staggered: each ring mounts after incremental delay
      for (let index = 0; index < ringCount; index++) {
        const timeout = setTimeout(() => {
          setMountedRings((prev) => {
            const next = [...prev];
            next[index] = true;
            return next;
          });
        }, index * staggerDelay);
        timeoutsRef.current.push(timeout);
      }
    } else {
      // Simultaneous: paint with value=0, then mount all in next frame
      requestAnimationFrame(() => {
        setMountedRings(Array.from({ length: ringCount }, () => true));
      });
    }

    return cleanupTimeouts;
  }, [animate, reduceMotion, ringCount, staggerDelay, cleanupTimeouts]);

  // Pulse on completion: track previous values to detect crossing 100%
  const prevValuesRef = useRef<number[]>(rings.map((r) => r.value));
  const [pulsingRings, setPulsingRings] = useState<boolean[]>(rings.map(() => false));
  const ringValuesKey = rings.map((r) => r.value).join(',');

  // Reset pulse tracking when ring count changes (reads ringsRef so values stay current
  // without re-running on every render).
  useEffect(() => {
    const current = ringsRef.current;
    prevValuesRef.current = current.map((r) => r.value);
    setPulsingRings(current.map(() => false));
  }, [ringCount]);

  useEffect(() => {
    const current = ringsRef.current;
    const currentValues = current.map((r) => r.value);
    const crossedComplete = currentValues.map((value, i) => {
      const prev = prevValuesRef.current[i] ?? 0;
      return value >= 100 && prev < 100;
    });

    // Fire onRingComplete callback for each ring that just reached 100%
    if (onRingComplete) {
      crossedComplete.forEach((crossed, i) => {
        if (crossed) {
          onRingComplete(i, current[i]);
        }
      });
    }

    // Trigger pulse animation
    if (pulseOnComplete && !reduceMotion && crossedComplete.some(Boolean)) {
      setPulsingRings(crossedComplete);
    }

    prevValuesRef.current = currentValues;
  }, [ringValuesKey, pulseOnComplete, reduceMotion, onRingComplete]);

  // Per-ring linear gradients. The defs are rendered via React (see hidden SVG below)
  // and the section's `color` is rewritten to `url(#…)` so Mantine sets the stroke via
  // its own `--curve-color` CSS variable. This survives every Mantine re-render without
  // any DOM mutation.
  const gradientDefs = rings
    .map((ring, index) => {
      if (!ring.gradient) {
        return null;
      }
      const id = `rp-grad-${instanceId}-${index}`;
      const cssDeg = ring.gradient.deg ?? 0;
      // CSS gradient deg → SVG transform deg: SVG default flows L→R, CSS 0° flows
      // bottom→top, so subtract 90° to align with the user's mental model.
      const svgDeg = cssDeg - 90;
      const fromColor = parseThemeColor({ color: ring.gradient.from, theme }).value;
      const toColor = parseThemeColor({ color: ring.gradient.to, theme }).value;
      return { id, fromColor, toColor, svgDeg };
    })
    .filter(
      (g): g is { id: string; fromColor: string; toColor: string; svgDeg: number } => g !== null
    );

  const handleAnimationEnd = useCallback((index: number) => {
    setPulsingRings((prev) => {
      const next = [...prev];
      next[index] = false;
      return next;
    });
  }, []);

  // Effective transition duration. Mantine's RingProgress already animates
  // stroke-dashoffset/dasharray/stroke whenever its `--rp-transition-duration`
  // is non-zero, so to animate value changes after mount we just keep a non-zero
  // duration when `animateValueChanges` is on. `prefers-reduced-motion` always wins.
  const effectiveTransitionDuration = reduceMotion
    ? 0
    : isEntering
      ? entranceDuration
      : animateValueChanges
        ? transitionDuration || 500
        : transitionDuration;

  // The three dimensions, as numbers and, when any follows the breakpoints, as CSS variables.
  // The numbers are then those of the base breakpoint: what a browser that cannot size an svg
  // circle from CSS draws.
  const dimensions = { size: size!, thickness: thickness!, gap: gap! };
  const isResponsive = Object.values(dimensions).some((value) => typeof value === 'object');
  const responsiveClassName = useRandomClassName();
  const base = getBaseDimensions(dimensions);
  const geometry = rings.map((_, index) => getRingGeometry(rings, index, base));
  const expressions = isResponsive
    ? rings.map((_, index) => getRingExpressions(rings, index))
    : undefined;

  // Per-ring hit testing for click and hover (#19): each ring's wrapper rectangle
  // overlaps the inner rings, so DOM hit-testing always lands on the topmost ring.
  // Instead, we attach a single set of handlers to the outer container and resolve
  // the actual ring from the cursor's radial distance to the centre.
  const hasInteractive = rings.some((r) => r.onClick || r.onHover);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const hoveredIndexRef = useRef<number | null>(null);
  hoveredIndexRef.current = hoveredIndex;

  const ringAtPoint = useCallback(
    (clientX: number, clientY: number, container: HTMLElement): number | null => {
      let current: RingsDimensions = { size: base.size, thickness: base.thickness, gap: base.gap };
      if (isResponsive) {
        const styles = getComputedStyle(container);
        const read = (name: string) => parseFloat(styles.getPropertyValue(`--rings-${name}`));
        current = { size: read('size'), thickness: read('thickness'), gap: read('gap') };
      }
      const rect = container.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      // In the units of the geometry, whatever theme.scale and the root font size make of them
      const r = Math.hypot(clientX - cx, clientY - cy) * (current.size / rect.width);
      const hit = ringsRef.current.findIndex((_, index) => {
        const ring = getRingGeometry(ringsRef.current, index, current);
        return Math.abs(r - ring.radius) <= ring.thickness / 2;
      });
      return hit === -1 ? null : hit;
    },
    [base.size, base.thickness, base.gap, isResponsive]
  );

  const handleContainerClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!hasInteractive) {
        return;
      }
      const idx = ringAtPoint(event.clientX, event.clientY, event.currentTarget);
      if (idx === null) {
        return;
      }
      const ring = ringsRef.current[idx];
      ring.onClick?.(ring, idx);
    },
    [hasInteractive, ringAtPoint]
  );

  const handleContainerMouseMove = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!hasInteractive) {
        return;
      }
      const idx = ringAtPoint(event.clientX, event.clientY, event.currentTarget);
      if (idx === hoveredIndexRef.current) {
        return;
      }
      const prev = hoveredIndexRef.current;
      if (prev !== null) {
        const prevRing = ringsRef.current[prev];
        prevRing.onHover?.(prevRing, prev, false);
      }
      setHoveredIndex(idx);
      if (idx !== null) {
        const newRing = ringsRef.current[idx];
        newRing.onHover?.(newRing, idx, true);
      }
    },
    [hasInteractive, ringAtPoint]
  );

  const handleContainerMouseLeave = useCallback(() => {
    if (hoveredIndexRef.current === null) {
      return;
    }
    const prev = hoveredIndexRef.current;
    const prevRing = ringsRef.current[prev];
    prevRing.onHover?.(prevRing, prev, false);
    setHoveredIndex(null);
  }, []);

  // Cursor follows the hovered ring: pointer when its consumer wants clicks.
  const containerCursor =
    hoveredIndex !== null && rings[hoveredIndex]?.onClick ? 'pointer' : undefined;

  // Glow: resolve default blur
  const glowBlur = glow === true ? 6 : typeof glow === 'number' ? glow : 0;

  // SVG transform for startAngle and direction
  // Mantine's RingProgress CSS applies rotate(-90deg) to start at 12 o'clock.
  // We must include that base rotation when overriding the transform.
  const svgTransform =
    startAngle !== 0 || direction === 'counterclockwise'
      ? `rotate(${-90 + (startAngle ?? 0)}deg)${direction === 'counterclockwise' ? ' scaleX(-1)' : ''}`
      : undefined;

  const rootSize = toLength(isResponsive ? 'var(--rings-size)' : base.size);

  const getStyles = useStyles<RingsProgressFactory>({
    name: 'RingsProgress',
    props,
    classes,
    className,
    // An array, not a spread: `style` may be a theme function or an array too. It comes last,
    // so it can still change the box the rings are drawn in.
    style: [{ width: rootSize, height: rootSize, cursor: containerCursor }, style],
    classNames,
    styles,
    unstyled,
    vars,
  });

  const content = (
    <Box
      {...getStyles('root', { className: isResponsive ? responsiveClassName : undefined })}
      {...others}
      role={others.role ?? 'group'}
      aria-label={
        others['aria-label'] ?? (others['aria-labelledby'] ? undefined : 'Progress rings')
      }
      onClick={hasInteractive ? handleContainerClick : others.onClick}
      onMouseMove={hasInteractive ? handleContainerMouseMove : others.onMouseMove}
      onMouseLeave={hasInteractive ? handleContainerMouseLeave : others.onMouseLeave}
      data-interactive={hasInteractive || undefined}
      data-hovered-ring={hoveredIndex ?? undefined}
    >
      {isResponsive && (
        <RingsProgressMediaVariables dimensions={dimensions} selector={`.${responsiveClassName}`} />
      )}
      {gradientDefs.length > 0 && (
        <svg aria-hidden style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
          <defs>
            {gradientDefs.map((g) => (
              <linearGradient
                key={g.id}
                id={g.id}
                gradientUnits="objectBoundingBox"
                gradientTransform={`rotate(${g.svgDeg}, 0.5, 0.5)`}
              >
                <stop offset="0%" stopColor={g.fromColor} />
                <stop offset="100%" stopColor={g.toColor} />
              </linearGradient>
            ))}
          </defs>
        </svg>
      )}
      {rings.map((ring, index) => {
        const {
          thickness: ringThicknessOverride,
          roundCaps: ringRoundCapsOverride,
          ariaLabel: ringAriaLabelOverride,
          glowIntensity,
          glowColor,
          rootColor: ringRootColor,
          onClick: ringOnClick,
          onHover: _ringOnHover,
          showValue: _ringShowValue,
          formatValue: _ringFormatValue,
          gradient: _ringGradient,
          ...ringSection
        } = ring;

        const parsedColor = parseThemeColor({ color: ring.color, theme });
        // Past 100 the dash array core draws the arc with is not valid, and the ring would jump
        const drawnValue = clamp(ring.value, 0, 100);
        const effectiveValue = animate && !mountedRings[index] ? 0 : drawnValue;
        const ringThickness = ringThicknessOverride ?? base.thickness;
        const { offset, size: ringSize } = geometry[index];
        const css = expressions?.[index];
        // The size of the drawing's own units, which cannot be zero: a ring with no room at the base
        // breakpoint may have it at a larger one.
        const drawingSize = css && ringSize <= 0 ? base.size : ringSize;
        const ringRoundCaps = ringRoundCapsOverride ?? roundCaps;
        const ringAriaLabel =
          ringAriaLabelOverride ?? `Ring ${index + 1}: ${Math.round(ring.value)}%`;

        // Glow: per-ring override or global
        const ringGlowBlur = glowIntensity ?? glowBlur;
        const ringGlowColor = glowColor
          ? parseThemeColor({ color: glowColor, theme }).value
          : parsedColor.value;

        const glowFilter =
          ringGlowBlur > 0 ? `drop-shadow(0 0 ${ringGlowBlur}px ${ringGlowColor})` : undefined;

        // Strip tooltip from section passed to RingProgress
        const { tooltip: _tooltip, ...sectionWithoutTooltip } = ringSection;

        // When this ring has a gradient, hand Mantine a `url(#…)` colour string so its
        // CSS variable `--curve-color` paints the stroke from our injected linearGradient.
        const sectionColor = ring.gradient
          ? `url(#rp-grad-${instanceId}-${index})`
          : (sectionWithoutTooltip as { color?: string }).color;

        const isPulsing = pulseOnComplete && pulsingRings[index];

        // Keyboard accessibility for rings with onClick: still expose role=button,
        // tabIndex=0, and Enter/Space activation. The mouse path is handled by the
        // container above via geometric hit-testing, but Tab navigation lands on
        // each individual ring rectangle and Enter/Space then triggers onClick.
        const interactive = Boolean(ringOnClick);
        const handleKeyDown = ringOnClick
          ? (event: React.KeyboardEvent<HTMLDivElement>) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                ringOnClick(ring, index);
              }
            }
          : undefined;

        return (
          <RingProgress
            key={index}
            rootColor={
              ringRootColor
                ? parseThemeColor({ color: ringRootColor, theme }).value
                : alpha(parsedColor.value, rootColorAlpha ?? 0.1)
            }
            size={drawingSize}
            thickness={ringThickness}
            roundCaps={ringRoundCaps}
            transitionDuration={effectiveTransitionDuration}
            sections={[
              {
                ...sectionWithoutTooltip,
                value: effectiveValue,
                color: sectionColor as MantineColor,
              },
            ]}
            role={interactive ? 'button' : 'progressbar'}
            {...(!interactive && {
              'aria-valuenow': Math.round(drawnValue),
              'aria-valuemin': 0,
              'aria-valuemax': 100,
              'aria-valuetext':
                drawnValue === ring.value ? undefined : `${Math.round(ring.value)}%`,
            })}
            aria-label={ringAriaLabel}
            tabIndex={interactive ? 0 : undefined}
            onKeyDown={handleKeyDown}
            // The ring itself has the role, the name and the value: its drawing says nothing more.
            // pathLength makes the dash array a percentage, valid at every size.
            attributes={{
              svg: { 'aria-hidden': true },
              curve: css && { pathLength: 100 },
            }}
            styles={
              glowFilter || svgTransform
                ? {
                    svg: {
                      ...(glowFilter ? { filter: glowFilter } : {}),
                      ...(svgTransform ? { transform: svgTransform } : {}),
                    },
                  }
                : undefined
            }
            {...getStyles('ring', {
              style: {
                position: 'absolute',
                top: toLength(css?.offset ?? offset),
                left: toLength(css?.offset ?? offset),
                ...(css && {
                  '--rp-size': toLength(css.size),
                  '--rings-ring-base': drawingSize,
                  '--rings-ring-size': `calc${css.size}`,
                  '--rings-ring-thickness': `calc(${css.thickness})`,
                  '--rings-ring-radius': `calc${css.radius}`,
                  '--rings-ring-value': effectiveValue,
                }),
              },
            })}
            data-responsive={isResponsive || undefined}
            data-pulsing={isPulsing || undefined}
            onAnimationEnd={isPulsing ? () => handleAnimationEnd(index) : undefined}
          />
        );
      })}
      {(showValues || rings.some((r) => r.showValue)) &&
        rings.map((ring, index) => {
          const shouldShow = ring.showValue ?? showValues;
          if (!shouldShow) {
            return null;
          }
          // Endpoint of this ring's arc, on its stroke centerline.
          const directionMultiplier = direction === 'counterclockwise' ? -1 : 1;
          const endAngleDeg =
            (startAngle ?? 0) + (clamp(ring.value, 0, 100) / 100) * 360 * directionMultiplier;
          // 0° points at 12 o'clock; positive angles rotate clockwise.
          const angleRad = (endAngleDeg * Math.PI) / 180;
          const x = Math.sin(angleRad);
          const y = -Math.cos(angleRad);
          const { radius } = (expressions ?? geometry)[index];
          const at = (direction: number) =>
            typeof radius === 'number'
              ? toLength(base.size / 2 + radius * direction)
              : toLength(`(var(--rings-size) / 2 + ${radius} * ${direction.toFixed(6)})`);
          const formatter = ring.formatValue ?? formatValue ?? ((v: number) => `${Math.round(v)}%`);
          // Default text colour: the ring's resolved colour, so each pill stays
          // visually tied to its ring. Override via the valueLabel Styles API.
          const labelColor = parseThemeColor({ color: ring.color, theme }).value;
          return (
            <Box
              key={`value-${index}`}
              {...getStyles('valueLabel', {
                style: {
                  position: 'absolute',
                  left: at(x),
                  top: at(y),
                  transform: 'translate(-50%, -50%)',
                  pointerEvents: 'none',
                  color: labelColor,
                },
              })}
              data-ring-index={index}
            >
              {formatter(ring.value)}
            </Box>
          );
        })}
      {label && <Box {...getStyles('label')}>{label}</Box>}
    </Box>
  );

  if (withTooltip) {
    const tooltipLabel = (
      <Stack gap={4}>
        {rings.map((ring, index) => {
          const parsedColor = parseThemeColor({ color: ring.color, theme });
          const tooltipContent = ring.tooltip ?? `${Math.round(ring.value)}%`;
          return (
            <Group key={index} gap="xs" wrap="nowrap">
              <ColorSwatch color={parsedColor.value} size={12} withShadow={false} />
              {typeof tooltipContent === 'string' ? (
                <Text size="xs">{tooltipContent}</Text>
              ) : (
                tooltipContent
              )}
            </Group>
          );
        })}
      </Stack>
    );

    return (
      <Tooltip.Floating label={tooltipLabel} {...globalTooltipProps}>
        {content}
      </Tooltip.Floating>
    );
  }

  return content;
});

RingsProgress.classes = classes;
RingsProgress.displayName = 'RingsProgress';
