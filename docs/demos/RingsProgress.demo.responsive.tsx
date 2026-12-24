import { RingsProgress } from '@gfazioli/mantine-rings-progress';
import { MantineDemo } from '@mantinex/demo';

function Demo() {
  return (
    <RingsProgress
      size={{ base: 140, sm: 200, lg: 280 }}
      thickness={{ base: 8, sm: 12, lg: 16 }}
      gap={{ base: 2, sm: 4, lg: 6 }}
      showValues
      rings={[
        { value: 80, color: 'red' },
        { value: 60, color: 'green' },
        { value: 35, color: 'cyan' },
      ]}
    />
  );
}

const code = `
import { RingsProgress } from '@gfazioli/mantine-rings-progress';

function Demo() {
  return (
    <RingsProgress
      size={{ base: 140, sm: 200, lg: 280 }}
      thickness={{ base: 8, sm: 12, lg: 16 }}
      gap={{ base: 2, sm: 4, lg: 6 }}
      showValues
      rings={[
        { value: 80, color: 'red' },
        { value: 60, color: 'green' },
        { value: 35, color: 'cyan' },
      ]}
    />
  );
}
`;

export const responsive: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  centered: true,
};
