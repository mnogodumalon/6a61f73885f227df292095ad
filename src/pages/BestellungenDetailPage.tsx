import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import type { Bestellungen, Teilnehmer, Speisekarte } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { Button } from '@/components/ui/button';
import { IconArrowLeft, IconTrash } from '@tabler/icons-react';
import {
  RecordView, RecordHeader, RecordKeyFacts, RecordSection, RecordField,
  RecordAttachments, RecordViewSkeleton, RecordViewEmpty,
} from '@/components/widgets/RecordView';
import { BestellungenDialog } from '@/components/dialogs/BestellungenDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formEnhancements } from '@/config/form-enhancements/Bestellungen';
import { evalComputed } from '@/config/form-enhancements/types';

export default function BestellungenDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [record, setRecord] = useState<Bestellungen | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [teilnehmerList, setTeilnehmerList] = useState<Teilnehmer[]>([]);
  const [speisekarteList, setSpeisekarteList] = useState<Speisekarte[]>([]);

  useEffect(() => { loadData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function loadData() {
    setLoading(true);
    try {
      const [mainData, teilnehmerData, speisekarteData] = await Promise.all([
        LivingAppsService.getBestellungen(),
        LivingAppsService.getTeilnehmer(),
        LivingAppsService.getSpeisekarte(),
      ]);
      setTeilnehmerList(teilnehmerData);
      setSpeisekarteList(speisekarteData);
      setRecord(mainData.find(r => r.record_id === id) ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(fields: Bestellungen['fields']) {
    if (!record) return;
    await LivingAppsService.updateBestellungenEntry(record.record_id, fields);
    await loadData();
    setEditing(false);
  }

  async function handleDelete() {
    if (!record) return;
    await LivingAppsService.deleteBestellungenEntry(record.record_id);
    setDeleteOpen(false);
    navigate('/bestellungen');
  }

  function getTeilnehmerDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return teilnehmerList.find(r => r.record_id === refId)?.fields.vorname ?? '—';
  }

  function getSpeisekarteDisplayName(url?: unknown) {
    if (!url) return '—';
    const refId = extractRecordId(url);
    return speisekarteList.find(r => r.record_id === refId)?.fields.gericht_name ?? '—';
  }

  if (loading) {
    return <RecordViewSkeleton />;
  }

  if (!record) {
    return (
      <RecordViewEmpty
        title="Eintrag nicht gefunden"
        action={
          <Button variant="ghost" onClick={() => navigate('/bestellungen')}>
            <IconArrowLeft className="h-4 w-4 mr-1.5" />
            Zurück
          </Button>
        }
      />
    );
  }

  return (
    <RecordView
      onBack={() => navigate('/bestellungen')}
      onEdit={() => setEditing(true)}
      backLabel="Zurück"
      editLabel="Bearbeiten"
    >
      <RecordHeader title={'Bestellungen'} />

      {(() => {
        const lookupLists: Record<string, unknown> = {
          teilnehmer: teilnehmerList,
          gerichte: speisekarteList,
        };
        const fmtComputed = (k: string, n: number) =>
          /(?:kosten|preis|betrag|gesamt|netto|brutto|summe|mwst|rabatt|anzahlung|umsatz|saldo)/i.test(k)
            ? n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
        const computedFacts = Object.entries(formEnhancements.computed)
          .map(([key, formula]) => {
            const v = evalComputed(formula, record!.fields as Record<string, unknown>, { lookupLists });
            return v != null
              ? { label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '), value: fmtComputed(key, v) }
              : null;
          })
          .filter((f): f is { label: string; value: string } => f !== null);
        return computedFacts.length > 0 ? <RecordKeyFacts items={computedFacts} /> : null;
      })()}

      <RecordSection title="Details" cols={2}>
        <RecordField label="Teilnehmer" value={getTeilnehmerDisplayName(record.fields.teilnehmer)} format="text" />
        <RecordField label="Gerichte" value={Array.isArray(record.fields.gerichte) ? record.fields.gerichte.map((u: unknown) => getSpeisekarteDisplayName(u)).join(', ') : null} format="text" />
        <RecordField label="Bestelldatum" value={record.fields.bestelldatum} format="datetime" />
        <RecordField label="Anmerkung zur Bestellung" value={record.fields.anmerkung} format="longtext" className="md:col-span-2" />
        <RecordField label="Status" value={record.fields.status} format="pill" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.BESTELLUNGEN} recordId={record.record_id} />

      <div className="flex justify-end pt-2">
        <Button variant="ghost" onClick={() => setDeleteOpen(true)} className="text-destructive hover:text-destructive">
          <IconTrash className="h-4 w-4 mr-1.5" />
          Löschen
        </Button>
      </div>

      <BestellungenDialog
        open={editing}
        onClose={() => setEditing(false)}
        onSubmit={handleUpdate}
        defaultValues={record.fields}
        recordId={record.record_id}
        teilnehmerList={teilnehmerList}
        speisekarteList={speisekarteList}
        enablePhotoScan={AI_PHOTO_SCAN['Bestellungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Bestellungen']}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Bestellungen löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
      />
    </RecordView>
  );
}
