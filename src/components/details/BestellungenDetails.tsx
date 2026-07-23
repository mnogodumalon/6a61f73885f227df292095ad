import type { Bestellungen, Teilnehmer, Speisekarte } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';

export interface BestellungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Bestellungen;
  /** N:1-Ziel „Teilnehmer": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  teilnehmerList: Teilnehmer[];
  /** Klick auf die Teilnehmer-Relation → overlay.push auf dessen Detail. */
  onOpenTeilnehmer?: (record: Teilnehmer) => void;
  /** N:1-Ziel „Speisekarte": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  speisekarteList: Speisekarte[];
  /** Klick auf die Speisekarte-Relation → overlay.push auf dessen Detail. */
  onOpenSpeisekarte?: (record: Speisekarte) => void;
}

export function BestellungenDetails({
  record,
  teilnehmerList,
  onOpenTeilnehmer,
  speisekarteList,
  onOpenSpeisekarte: _onOpenSpeisekarte,
}: BestellungenDetailsProps) {
  const teilnehmerTarget = teilnehmerList.find(r => r.record_id === extractRecordId(record.fields.teilnehmer));
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Gerichte" value={Array.isArray(record.fields.gerichte) ? record.fields.gerichte.map((u: unknown) => speisekarteList.find(t => t.record_id === extractRecordId(u))?.fields.gericht_name ?? '—').join(', ') : null} format="text" />
        <RecordField label="Bestelldatum" value={record.fields.bestelldatum} format="datetime" />
        <RecordField label="Anmerkung zur Bestellung" value={record.fields.anmerkung} format="longtext" className="md:col-span-2" />
        <RecordField label="Status" value={record.fields.status} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title="Verknüpft" cols={1}>
        <RecordRelation
          label="Teilnehmer"
          name={teilnehmerTarget?.fields.vorname ?? '—'}
          meta={[teilnehmerTarget?.fields.nachname].filter(Boolean).join(' · ') || undefined}
          onClick={teilnehmerTarget && onOpenTeilnehmer ? () => onOpenTeilnehmer!(teilnehmerTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.BESTELLUNGEN} recordId={record.record_id} />
    </>
  );
}
