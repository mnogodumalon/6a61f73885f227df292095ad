import type { Teilnehmer, Bestellungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface TeilnehmerDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Teilnehmer;
  /** 1:N „Bestellungen": VOLLE Liste — der Block filtert auf diesen Record. */
  bestellungenList: Bestellungen[];
  /** Zeilen-Klick → overlay.push auf das Bestellungen-Detail (nie der Edit-Dialog). */
  onOpenBestellungen: (record: Bestellungen) => void;
  /** Kontextuelles „+": öffnet den Bestellungen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellungen: () => void;
}

export function TeilnehmerDetails({
  record,
  bestellungenList,
  onOpenBestellungen,
  onAddBestellungen,
}: TeilnehmerDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Vorname" value={record.fields.vorname} format="text" />
        <RecordField label="Nachname" value={record.fields.nachname} format="text" />
        <RecordField label="Bemerkung" value={record.fields.bemerkung} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <SatelliteSection
        title="Bestellungen"
        items={bestellungenList.filter(r => extractRecordId(r.fields.teilnehmer) === record.record_id)}
        map={r => ({ name: 'Bestellungen', meta: r.fields.bestelldatum })}
        onOpen={onOpenBestellungen}
        onAdd={onAddBestellungen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.TEILNEHMER} recordId={record.record_id} />
    </>
  );
}
