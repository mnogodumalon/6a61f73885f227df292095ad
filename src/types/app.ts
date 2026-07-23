// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Speisekarte {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    gericht_name?: string;
    kategorie?: LookupValue;
    preis?: number;
    beschreibung?: string;
    hinweise?: LookupValue[];
  };
}

export interface Teilnehmer {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    bemerkung?: string;
  };
}

export interface Bestellungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    teilnehmer?: string; // applookup -> URL zu 'Teilnehmer' Record
    gerichte?: string;
    bestelldatum?: string; // Format: YYYY-MM-DD oder ISO String
    anmerkung?: string;
    status?: LookupValue;
  };
}

export const APP_IDS = {
  SPEISEKARTE: '6a61f71df02c6f210ee18862',
  TEILNEHMER: '6a61f722d7bf4988eb5598bd',
  BESTELLUNGEN: '6a61f723e17489ccf71788e5',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'speisekarte': {
    kategorie: [{ key: "hauptgericht", label: "Hauptgericht" }, { key: "dessert", label: "Dessert" }, { key: "getraenk", label: "Getränk" }, { key: "beilage", label: "Beilage" }, { key: "vorspeise", label: "Vorspeise" }],
    hinweise: [{ key: "vegetarisch", label: "Vegetarisch" }, { key: "vegan", label: "Vegan" }, { key: "glutenfrei", label: "Glutenfrei" }, { key: "laktosefrei", label: "Laktosefrei" }, { key: "scharf", label: "Scharf" }, { key: "enthaelt_nuesse", label: "Enthält Nüsse" }],
  },
  'bestellungen': {
    status: [{ key: "offen", label: "Offen" }, { key: "bestaetigt", label: "Bestätigt" }, { key: "geliefert", label: "Geliefert" }, { key: "storniert", label: "Storniert" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'speisekarte': {
    'gericht_name': 'string/text',
    'kategorie': 'lookup/select',
    'preis': 'number',
    'beschreibung': 'string/textarea',
    'hinweise': 'multiplelookup/checkbox',
  },
  'teilnehmer': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'bemerkung': 'string/textarea',
  },
  'bestellungen': {
    'teilnehmer': 'applookup/select',
    'gerichte': 'multipleapplookup/select',
    'bestelldatum': 'date/datetimeminute',
    'anmerkung': 'string/textarea',
    'status': 'lookup/select',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateSpeisekarte = StripLookup<Speisekarte['fields']>;
export type CreateTeilnehmer = StripLookup<Teilnehmer['fields']>;
export type CreateBestellungen = StripLookup<Bestellungen['fields']>;