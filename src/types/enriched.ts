import type { Bestellungen } from './app';

export type EnrichedBestellungen = Bestellungen & {
  teilnehmerName: string;
  gerichteName: string;
};
