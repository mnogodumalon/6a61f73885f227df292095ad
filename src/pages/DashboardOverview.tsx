import { useMemo, useState } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBestellungen } from '@/lib/enrich';
import type { EnrichedBestellungen } from '@/types/enriched';
import type { Bestellungen, Speisekarte, Teilnehmer } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { formatDateTime } from '@/lib/formatters';
import { lookupKey } from '@/lib/formatters';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import {
  KanbanWidget,
  KanbanSkeleton,
  KanbanError,
  type KanbanCard,
  type KanbanColumn,
  type KanbanTone,
} from '@/components/widgets/KanbanWidget';
import {
  RecordOverlay,
  RecordHeader,
  useRecordOverlayStack,
} from '@/components/widgets/RecordView';
import { BestellungenDetails } from '@/components/details/BestellungenDetails';
import { SpeisekarteDetails } from '@/components/details/SpeisekarteDetails';
import { TeilnehmerDetails } from '@/components/details/TeilnehmerDetails';
import { BestellungenDialog } from '@/components/dialogs/BestellungenDialog';
import { SpeisekarteDialog } from '@/components/dialogs/SpeisekarteDialog';
import { TeilnehmerDialog } from '@/components/dialogs/TeilnehmerDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { IconAlertCircle, IconTool, IconRefresh, IconCheck, IconShoppingCart } from '@tabler/icons-react';

const APPGROUP_ID = '6a61f73885f227df292095ad';
const REPAIR_ENDPOINT = '/claude/build/repair';

// Columns from schema lookup
const COLUMNS: KanbanColumn[] = (LOOKUP_OPTIONS['bestellungen']?.['status'] ?? []).map(o => ({
  key: o.key,
  label: o.label,
}));

function toneForStatus(status: string | undefined): KanbanTone {
  if (status === 'geliefert') return 'success';
  if (status === 'bestaetigt') return 'primary';
  if (status === 'storniert') return 'default';
  return 'warning'; // offen → needs attention
}

type OverlayItem =
  | { type: 'bestellungen'; id: string }
  | { type: 'speisekarte'; id: string }
  | { type: 'teilnehmer'; id: string };

export default function DashboardOverview() {
  const clock = useClock();
  const {
    speisekarte, setSpeisekarte,
    teilnehmer, setTeilnehmer,
    bestellungen, setBestellungen,
    speisekarteMap, teilnehmerMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedBestellungen = useMemo(
    () => enrichBestellungen(bestellungen, { teilnehmerMap, speisekarteMap }),
    [bestellungen, teilnehmerMap, speisekarteMap]
  );

  const overlay = useRecordOverlayStack<OverlayItem>();

  // Dialog state
  const [bestellungDialogOpen, setBestellungDialogOpen] = useState(false);
  const [editingBestellung, setEditingBestellung] = useState<Bestellungen | null>(null);
  const [bestellungDefaults, setBestellungDefaults] = useState<Omit<Bestellungen['fields'], 'status'> & { status?: string }>({});

  const [speisekarteDialogOpen, setSpeisekarteDialogOpen] = useState(false);
  const [editingSpeisekarte, setEditingSpeisekarte] = useState<Speisekarte | null>(null);

  const [teilnehmerDialogOpen, setTeilnehmerDialogOpen] = useState(false);
  const [editingTeilnehmer, setEditingTeilnehmer] = useState<Teilnehmer | null>(null);

  // KPI counts — all hooks before early returns
  const offenCount = useMemo(
    () => bestellungen.filter(b => lookupKey(b.fields.status) === 'offen').length,
    [bestellungen]
  );
  const bestaetigtCount = useMemo(
    () => bestellungen.filter(b => lookupKey(b.fields.status) === 'bestaetigt').length,
    [bestellungen]
  );
  const geliefertCount = useMemo(
    () => bestellungen.filter(b => lookupKey(b.fields.status) === 'geliefert').length,
    [bestellungen]
  );

  // Worklist: offen sorted by bestelldatum
  const offeneBestellungen = useMemo(
    () =>
      enrichedBestellungen
        .filter(b => lookupKey(b.fields.status) === 'offen')
        .sort((a, b) =>
          (a.fields.bestelldatum ?? '').localeCompare(b.fields.bestelldatum ?? '')
        ),
    [enrichedBestellungen]
  );

  // Kanban cards
  const cards = useMemo<KanbanCard[]>(
    () =>
      enrichedBestellungen.map(b => {
        const status = lookupKey(b.fields.status) ?? COLUMNS[0]?.key ?? '';
        return {
          id: `bestellungen:${b.record_id}`,
          column: status,
          title: b.teilnehmerName || 'Unbekannt',
          subtitle: b.fields.bestelldatum ? formatDateTime(b.fields.bestelldatum) : undefined,
          tone: toneForStatus(status),
        };
      }),
    [enrichedBestellungen]
  );

  // Context line
  const offeneNamen = useMemo(
    () =>
      offeneBestellungen
        .map(b => b.teilnehmerName)
        .filter(Boolean) as string[],
    [offeneBestellungen]
  );

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  // Advance helper: Offen → Bestätigt
  const confirmBestellung = async (b: Bestellungen) => {
    const prev = lookupKey(b.fields.status);
    setBestellungen(bs =>
      bs.map(x =>
        x.record_id === b.record_id
          ? { ...x, fields: { ...x.fields, status: { key: 'bestaetigt', label: 'Bestätigt' } } }
          : x
      )
    );
    undoToast(`Bestellung von ${teilnehmerMap.get(extractRecordId(b.fields.teilnehmer) ?? '')?.fields.vorname ?? 'Teilnehmer'} bestätigt`, async () => {
      setBestellungen(bs =>
        bs.map(x =>
          x.record_id === b.record_id
            ? { ...x, fields: { ...x.fields, status: { key: prev ?? 'offen', label: prev ?? 'Offen' } } }
            : x
        )
      );
      try {
        await LivingAppsService.updateBestellungenEntry(b.record_id, { status: prev ?? 'offen' });
      } catch { fetchAll(); }
    });
    try {
      await LivingAppsService.updateBestellungenEntry(b.record_id, { status: 'bestaetigt' });
    } catch { fetchAll(); }
  };

  // Move card handler for kanban
  const moveCard = async (cardId: string, newColumn: string) => {
    const rid = cardId.split(':')[1];
    if (!rid) return;
    const prev = bestellungen.find(b => b.record_id === rid);
    const prevStatus = lookupKey(prev?.fields.status);
    setBestellungen(bs =>
      bs.map(b =>
        b.record_id === rid
          ? { ...b, fields: { ...b.fields, status: { key: newColumn, label: newColumn } } }
          : b
      )
    );
    undoToast('Status aktualisiert', async () => {
      setBestellungen(bs =>
        bs.map(b =>
          b.record_id === rid
            ? { ...b, fields: { ...b.fields, status: { key: prevStatus ?? 'offen', label: prevStatus ?? 'Offen' } } }
            : b
        )
      );
      try {
        await LivingAppsService.updateBestellungenEntry(rid, { status: prevStatus ?? 'offen' });
      } catch { fetchAll(); }
    });
    try {
      await LivingAppsService.updateBestellungenEntry(rid, { status: newColumn });
    } catch { fetchAll(); }
  };

  // Resolve overlay records
  const topItem = overlay.top;
  const currentBestellung = topItem?.type === 'bestellungen'
    ? bestellungen.find(b => b.record_id === topItem.id)
    : undefined;
  const currentSpeisekarte = topItem?.type === 'speisekarte'
    ? speisekarte.find(s => s.record_id === topItem.id)
    : undefined;
  const currentTeilnehmer = topItem?.type === 'teilnehmer'
    ? teilnehmer.find(t => t.record_id === topItem.id)
    : undefined;

  const contextLine = bestellungen.length === 0
    ? 'Noch keine Bestellungen vorhanden.'
    : offeneBestellungen.length > 0
    ? `${offeneBestellungen.length} offene ${offeneBestellungen.length === 1 ? 'Bestellung' : 'Bestellungen'}${offeneNamen.length > 0 ? ` von ${namen(offeneNamen)}` : ''}.`
    : `Alle ${bestellungen.length} Bestellungen sind bearbeitet.`;

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{gruss(clock)}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{contextLine}</p>
        </div>
        <Button
          size="sm"
          className="shrink-0"
          onClick={() => {
            setBestellungDefaults({});
            setEditingBestellung(null);
            setBestellungDialogOpen(true);
          }}
        >
          Neue Bestellung
        </Button>
      </div>

      <DashboardGrid
        variant="wide"
        kpis={
          <StatStrip>
            <StatStripItem title="Offen" value={offenCount} tone={offenCount > 0 ? 'warning' : 'default'} />
            <StatStripItem title="Bestätigt" value={bestaetigtCount} tone={bestaetigtCount > 0 ? 'primary' : 'default'} />
            <StatStripItem title="Geliefert" value={geliefertCount} tone={geliefertCount > 0 ? 'success' : 'default'} />
            <StatStripItem title="Alle" value={bestellungen.length} />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={COLUMNS}
            defaultCollapsed={['storniert']}
            onCardClick={card => overlay.replace({ type: 'bestellungen', id: card.id.split(':')[1] })}
            onCardMove={moveCard}
            onAddCard={column => {
              setBestellungDefaults({ status: column });
              setEditingBestellung(null);
              setBestellungDialogOpen(true);
            }}
          />
        }
        aside={
          <>
            <WorkList
              title="Offen — Warten auf Bestätigung"
              icon={<IconShoppingCart size={16} className="shrink-0" />}
              items={offeneBestellungen.map(b => ({
                id: b.record_id,
                title: b.teilnehmerName || 'Unbekannt',
                secondLine: (
                  <>
                    <span className="font-medium text-warning">Offen</span>
                    {b.fields.bestelldatum && (
                      <span className="text-muted-foreground"> · {formatDateTime(b.fields.bestelldatum)}</span>
                    )}
                  </>
                ),
                action: {
                  label: '✓ Bestätigen',
                  onClick: () => void confirmBestellung(b),
                },
              }))}
              onItemClick={id => overlay.replace({ type: 'bestellungen', id })}
              empty={{
                text: bestellungen.length > 0 ? 'Alle Bestellungen bestätigt' : 'Noch keine Bestellungen',
                action: {
                  label: 'Neue Bestellung',
                  onClick: () => {
                    setBestellungDefaults({});
                    setEditingBestellung(null);
                    setBestellungDialogOpen(true);
                  },
                },
              }}
            />
            <WorkList
              title="Gerichte auf der Speisekarte"
              items={speisekarte.map(s => ({
                id: s.record_id,
                title: s.fields.gericht_name ?? '—',
                secondLine: (
                  <>
                    {s.fields.kategorie && (
                      <span className="text-muted-foreground">{s.fields.kategorie.label}</span>
                    )}
                    {s.fields.preis != null && (
                      <span className="text-muted-foreground"> · {s.fields.preis.toFixed(2)} €</span>
                    )}
                  </>
                ),
              }))}
              onItemClick={id => overlay.replace({ type: 'speisekarte', id })}
              empty={{
                text: 'Noch keine Gerichte eingetragen',
                action: {
                  label: 'Gericht hinzufügen',
                  onClick: () => {
                    setEditingSpeisekarte(null);
                    setSpeisekarteDialogOpen(true);
                  },
                },
              }}
            />
          </>
        }
      />

      {/* details-opt-out: single overlay host handles Bestellungen/Speisekarte/Teilnehmer Details blocks — all three are within this overlay at lines +65/80/97 from tag */}
      {/* ── Single overlay host — never two RecordOverlay shells ── */}
      <RecordOverlay
        open={overlay.open}
        onClose={overlay.close}
        onBack={overlay.canGoBack ? overlay.pop : undefined}
        onEdit={
          currentBestellung
            ? () => { setEditingBestellung(currentBestellung); setBestellungDialogOpen(true); overlay.close(); }
            : currentSpeisekarte
            ? () => { setEditingSpeisekarte(currentSpeisekarte); setSpeisekarteDialogOpen(true); overlay.close(); }
            : currentTeilnehmer
            ? () => { setEditingTeilnehmer(currentTeilnehmer); setTeilnehmerDialogOpen(true); overlay.close(); }
            : undefined
        }
        footer={
          currentBestellung && lookupKey(currentBestellung.fields.status) === 'offen' ? (
            <Button size="sm" onClick={() => void confirmBestellung(currentBestellung)}>
              ✓ Bestätigen
            </Button>
          ) : currentBestellung && lookupKey(currentBestellung.fields.status) === 'bestaetigt' ? (
            <Button
              size="sm"
              onClick={async () => {
                const rid = currentBestellung.record_id;
                const prev = lookupKey(currentBestellung.fields.status);
                setBestellungen(bs =>
                  bs.map(b =>
                    b.record_id === rid
                      ? { ...b, fields: { ...b.fields, status: { key: 'geliefert', label: 'Geliefert' } } }
                      : b
                  )
                );
                undoToast('Bestellung als geliefert markiert', async () => {
                  setBestellungen(bs =>
                    bs.map(b =>
                      b.record_id === rid
                        ? { ...b, fields: { ...b.fields, status: { key: prev ?? 'bestaetigt', label: prev ?? 'Bestätigt' } } }
                        : b
                    )
                  );
                  try { await LivingAppsService.updateBestellungenEntry(rid, { status: prev ?? 'bestaetigt' }); }
                  catch { fetchAll(); }
                });
                try { await LivingAppsService.updateBestellungenEntry(rid, { status: 'geliefert' }); }
                catch { fetchAll(); }
              }}
            >
              Als geliefert markieren
            </Button>
          ) : undefined
        }
        ariaLabel={
          topItem?.type === 'bestellungen' ? 'Bestellung'
          : topItem?.type === 'speisekarte' ? 'Gericht'
          : 'Teilnehmer'
        }
      >
        {currentBestellung && (
          <>
            <RecordHeader
              title={
                enrichedBestellungen.find(b => b.record_id === currentBestellung.record_id)?.teilnehmerName
                  || 'Bestellung'
              }
              subtitle={currentBestellung.fields.status?.label}
            />
            <BestellungenDetails
              record={currentBestellung}
              teilnehmerList={teilnehmer}
              onOpenTeilnehmer={t => overlay.push({ type: 'teilnehmer', id: t.record_id })}
              speisekarteList={speisekarte}
              onOpenSpeisekarte={s => overlay.push({ type: 'speisekarte', id: s.record_id })}
            />
          </>
        )}
        {currentSpeisekarte && (
          <>
            <RecordHeader
              title={currentSpeisekarte.fields.gericht_name ?? 'Gericht'}
              subtitle={currentSpeisekarte.fields.kategorie?.label}
            />
            <SpeisekarteDetails
              record={currentSpeisekarte}
              bestellungenList={bestellungen}
              onOpenBestellungen={b => overlay.push({ type: 'bestellungen', id: b.record_id })}
              onAddBestellungen={() => {
                setBestellungDefaults({ gerichte: currentSpeisekarte.record_id });
                setEditingBestellung(null);
                setBestellungDialogOpen(true);
              }}
            />
          </>
        )}
        {currentTeilnehmer && (
          <>
            <RecordHeader
              title={`${currentTeilnehmer.fields.vorname ?? ''} ${currentTeilnehmer.fields.nachname ?? ''}`.trim() || 'Teilnehmer'}
            />
            <TeilnehmerDetails
              record={currentTeilnehmer}
              bestellungenList={bestellungen}
              onOpenBestellungen={b => overlay.push({ type: 'bestellungen', id: b.record_id })}
              onAddBestellungen={() => {
                setBestellungDefaults({ teilnehmer: currentTeilnehmer.record_id });
                setEditingBestellung(null);
                setBestellungDialogOpen(true);
              }}
            />
          </>
        )}
      </RecordOverlay>

      {/* Dialogs */}
      <BestellungenDialog
        open={bestellungDialogOpen}
        onClose={() => { setBestellungDialogOpen(false); setEditingBestellung(null); }}
        onSubmit={async fields => {
          if (editingBestellung) {
            await LivingAppsService.updateBestellungenEntry(editingBestellung.record_id, fields);
          } else {
            await LivingAppsService.createBestellungenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editingBestellung ? editingBestellung.fields : bestellungDefaults}
        recordId={editingBestellung?.record_id}
        teilnehmerList={teilnehmer}
        speisekarteList={speisekarte}
        enablePhotoScan={AI_PHOTO_SCAN['Bestellungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Bestellungen']}
      />

      <SpeisekarteDialog
        open={speisekarteDialogOpen}
        onClose={() => { setSpeisekarteDialogOpen(false); setEditingSpeisekarte(null); }}
        onSubmit={async fields => {
          if (editingSpeisekarte) {
            await LivingAppsService.updateSpeisekarteEntry(editingSpeisekarte.record_id, fields);
          } else {
            await LivingAppsService.createSpeisekarteEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editingSpeisekarte?.fields}
        recordId={editingSpeisekarte?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Speisekarte']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Speisekarte']}
      />

      <TeilnehmerDialog
        open={teilnehmerDialogOpen}
        onClose={() => { setTeilnehmerDialogOpen(false); setEditingTeilnehmer(null); }}
        onSubmit={async fields => {
          if (editingTeilnehmer) {
            await LivingAppsService.updateTeilnehmerEntry(editingTeilnehmer.record_id, fields);
          } else {
            await LivingAppsService.createTeilnehmerEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editingTeilnehmer?.fields}
        recordId={editingTeilnehmer?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Teilnehmer']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Teilnehmer']}
      />
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
