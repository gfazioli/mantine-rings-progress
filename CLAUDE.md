# CLAUDE.md

## Project
`@gfazioli/mantine-rings-progress` renders multiple concentric ring progress indicators inspired by Apple Watch activity rings. It wraps Mantine's native `RingProgress` with configurable gap, thickness, per-ring customization, animations, glow effects, and accessibility.

## Commands
| Command | Purpose |
|---------|---------|
| `yarn build` | Build the npm package via Rollup |
| `yarn dev` | Start the Next.js docs dev server (port 9281) |
| `yarn test` | Full test suite (syncpack + oxfmt + typecheck + lint + jest) |
| `yarn jest` | Run only Jest unit tests |
| `yarn docgen` | Generate component API docs (docgen.json) |
| `yarn docs:build` | Build the Next.js docs site for production |
| `yarn docs:deploy` | Build and deploy docs to GitHub Pages |
| `yarn lint` | Run oxlint + Stylelint |
| `yarn format:write` | Format all files with oxfmt |
| `yarn storybook` | Start Storybook dev server |
| `yarn clean` | Remove build artifacts |
| `yarn release:patch` | Bump patch version and deploy docs |
| `diny yolo` | AI-assisted commit (stage all, generate message, commit + push); it needs a TTY, so from Claude Code commit with `git commit` + `git push` |

> **Important**: After changing the public API, always run `yarn clean && yarn build` before `yarn test`.

## Architecture

### Workspace Layout
Yarn workspaces monorepo with two workspaces: `package/` (npm package) and `docs/` (Next.js 16 documentation site).

### Package Source (`package/src/`)
- `RingsProgress.tsx` -- Main component using Mantine's `factory()` pattern. Takes a `rings` array and renders multiple native `RingProgress` instances with decreasing sizes and positional offsets to create concentric rings.
- `rings-geometry.ts` -- Offset, size, thickness and radius of each ring, twice: in numbers, and as CSS expressions for responsive dimensions. A test keeps the two in step; change them together. It repeats core's formula (radius = 45% of the size minus the thickness, thickness at most a quarter), so check it when Mantine touches `RingProgress`.
- `RingsProgress.module.css` -- Styles for root positioning, label centering, and pulse animation keyframes.
- `index.ts` -- Public exports (component + types).

### Build Pipeline
Rollup bundles to dual ESM/CJS with `'use client'` banner. CSS modules hashed with `hash-css-selector` (prefix `me`). TypeScript declarations via `rollup-plugin-dts`. CSS split into `styles.css` and `styles.layer.css`.

## Component Details
- Inner rings are positioned absolutely; each ring's offset is computed cumulatively to support per-ring thickness.
- Entrance animation uses `useState` + `requestAnimationFrame` (or staggered `setTimeout`) with CSS `transitionDuration` on the native `RingProgress`.
- Responsive dimensions: core draws each circle in attributes, for one size. CSS properties override attributes, so with `data-responsive` the module's `r`, `stroke-width` and `stroke-dasharray` come from `--rings-*`, in the units of the base size's viewBox, and `pathLength="100"` makes the dashes percentages. With plain numbers none of this applies.
- The entrance keeps its duration through `isEntering`, on a timer. Never derive it from the rings being mounted: the last ring starts to grow in that same render (#62).
- Never hand core a value past 100: its dash array goes negative, which is invalid, and the ring jumps (#64).
- jsdom drops a `left` or `width` with `var()` in it: test the lengths on the server's markup.
- Glow effect via CSS `filter: drop-shadow()` on the SVG element.
- Unified tooltip wraps the entire component with `Tooltip.Floating`.
- Accessibility: `role="group"` on root, `role="progressbar"` with ARIA attributes on each ring, `useReducedMotion` support.

## Testing
Jest with `jsdom`, `esbuild-jest` transform, CSS mocked via `identity-obj-proxy`. Tests use `@mantine-tests/core` render helper.

## Ecosystem
This repo is part of the Mantine Extensions ecosystem, derived from the `mantine-base-component` template. See the workspace (the parent directory) for:
- Development checklist and cross-cutting patterns (compound components, responsive CSS, GitHub sync): the workspace's `.claude/rules/component-development.md`, which loads with this repo's files
- Update packages workflow: the workspace's `fleet-maintenance` skill
- Release process: the workspace's `/release` command
