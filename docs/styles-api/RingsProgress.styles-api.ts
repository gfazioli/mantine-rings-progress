import type { RingsProgressFactory } from '@gfazioli/mantine-rings-progress';
import type { StylesApiData } from '../components/styles-api.types';

export const RingsProgressStylesApi: StylesApiData<RingsProgressFactory> = {
  selectors: {
    root: 'Root element',
    ring: 'Ring element',
    label: 'Label element centered in the rings',
    valueLabel:
      'Value label positioned at the endpoint of a ring (when `showValues` or `showValue` is true)',
  },

  vars: {
    root: {
      '--rings-size': 'Size in use, without a unit, when a dimension is responsive',
      '--rings-thickness': 'Ring thickness in use, without a unit, when a dimension is responsive',
      '--rings-gap': 'Gap in use, without a unit, when a dimension is responsive',
      '--rp-transition-duration':
        'Set internally on each `RingProgress` child by the `transitionDuration` prop — not directly customizable via CSS',
    },
  },

  modifiers: [
    {
      modifier: 'data-responsive',
      selector: 'ring',
      condition: '`size`, `thickness` or `gap` is a breakpoint object',
    },
    {
      modifier: 'data-pulsing',
      selector: 'ring',
      condition: '`pulseOnComplete` is true and ring reaches 100%',
    },
  ],
};
