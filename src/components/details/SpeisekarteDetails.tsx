import type { Speisekarte, Bestellungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { SatelliteSection } from '@/components/SatelliteSection';

export interface SpeisekarteDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Speisekarte;
  /** 1:N „Bestellungen": VOLLE Liste — der Block filtert auf diesen Record. */
  bestellungenList: Bestellungen[];
  /** Zeilen-Klick → overlay.push auf das Bestellungen-Detail (nie der Edit-Dialog). */
  onOpenBestellungen: (record: Bestellungen) => void;
  /** Kontextuelles „+": öffnet den Bestellungen-Dialog mit diesem Record vorgesetzt. */
  onAddBestellungen: () => void;
}

export function SpeisekarteDetails({
  record,
  bestellungenList,
  onOpenBestellungen,
  onAddBestellungen,
}: SpeisekarteDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Name des Gerichts" value={record.fields.gericht_name} format="text" />
        <RecordField label="Kategorie" value={record.fields.kategorie} format="pill" />
        <RecordField label="Preis (€)" value={record.fields.preis} format="text" />
        <RecordField label="Beschreibung" value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label="Hinweise" value={Array.isArray(record.fields.hinweise) ? record.fields.hinweise.map((v: unknown) => (v && typeof v === 'object' && 'label' in v) ? (v as {label: unknown}).label : v).join(', ') : null} format="text" />
      </RecordSection>

      <SatelliteSection
        title="Bestellungen"
        items={bestellungenList.filter(r => Array.isArray(r.fields.gerichte) && r.fields.gerichte.some((u: unknown) => extractRecordId(u) === record.record_id))}
        map={r => ({ name: 'Bestellungen', meta: r.fields.bestelldatum })}
        onOpen={onOpenBestellungen}
        onAdd={onAddBestellungen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.SPEISEKARTE} recordId={record.record_id} />
    </>
  );
}
