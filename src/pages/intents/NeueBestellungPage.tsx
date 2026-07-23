import { useState, useEffect, useCallback } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import type { Speisekarte, Teilnehmer } from '@/types/app';
import {
  IconChefHat,
  IconCheck,
  IconUser,
  IconShoppingCart,
  IconArrowRight,
  IconArrowLeft,
  IconPlus,
} from '@tabler/icons-react';

// ---- helpers ----------------------------------------------------------------

function formatPrice(price: number | undefined): string {
  if (price == null) return '€0,00';
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(price);
}

function nowDatetimeLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const STATUS_OPTIONS = LOOKUP_OPTIONS['bestellungen']?.['status'] ?? [];
const DEFAULT_STATUS = STATUS_OPTIONS[0]?.key ?? 'offen';

const WIZARD_STEPS = [
  { label: 'Teilnehmer' },
  { label: 'Gerichte' },
  { label: 'Bestätigung' },
];

// ---- component --------------------------------------------------------------

export default function NeueBestellungPage() {
  // -- data state --
  const [teilnehmerList, setTeilnehmerList] = useState<Teilnehmer[]>([]);
  const [speisekarteList, setSpeisekarteList] = useState<Speisekarte[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // -- wizard state --
  const [step, setStep] = useState(1);
  const [selectedTeilnehmer, setSelectedTeilnehmer] = useState<Teilnehmer | null>(null);
  const [selectedGerichte, setSelectedGerichte] = useState<Set<string>>(new Set());
  const [anmerkung, setAnmerkung] = useState('');
  const [bestelldatum, setBestelldatum] = useState(nowDatetimeLocal());
  const [status, setStatus] = useState(DEFAULT_STATUS);

  // -- inline new-Teilnehmer form --
  const [showNewTeilnehmer, setShowNewTeilnehmer] = useState(false);
  const [newVorname, setNewVorname] = useState('');
  const [newNachname, setNewNachname] = useState('');
  const [newBemerkung, setNewBemerkung] = useState('');
  const [savingTeilnehmer, setSavingTeilnehmer] = useState(false);
  const [teilnehmerError, setTeilnehmerError] = useState<string | null>(null);

  // -- submit state --
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // ---- data loading ----------------------------------------------------------

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, s] = await Promise.all([
        LivingAppsService.getTeilnehmer(),
        LivingAppsService.getSpeisekarte(),
      ]);
      setTeilnehmerList(t);
      setSpeisekarteList(s);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ---- computed ---------------------------------------------------------------

  const selectedDishes = speisekarteList.filter(s => selectedGerichte.has(s.record_id));
  const totalPrice = selectedDishes.reduce((sum, d) => sum + (d.fields.preis ?? 0), 0);

  // ---- handlers ---------------------------------------------------------------

  function toggleGericht(id: string) {
    setSelectedGerichte(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function handleCreateTeilnehmer() {
    if (!newVorname.trim() || !newNachname.trim()) {
      setTeilnehmerError('Vorname und Nachname sind erforderlich.');
      return;
    }
    setSavingTeilnehmer(true);
    setTeilnehmerError(null);
    try {
      await LivingAppsService.createTeilnehmerEntry({
        vorname: newVorname.trim(),
        nachname: newNachname.trim(),
        bemerkung: newBemerkung.trim() || undefined,
      });
      await fetchAll();
      setShowNewTeilnehmer(false);
      setNewVorname('');
      setNewNachname('');
      setNewBemerkung('');
    } catch (err) {
      setTeilnehmerError(err instanceof Error ? err.message : 'Fehler beim Erstellen.');
    } finally {
      setSavingTeilnehmer(false);
    }
  }

  async function handleSubmit() {
    if (!selectedTeilnehmer || selectedGerichte.size === 0) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const gerichteUrls = Array.from(selectedGerichte).map(id =>
        createRecordUrl(APP_IDS.SPEISEKARTE, id)
      );
      await LivingAppsService.createBestellungenEntry({
        teilnehmer: createRecordUrl(APP_IDS.TEILNEHMER, selectedTeilnehmer.record_id),
        gerichte: gerichteUrls.length > 0 ? gerichteUrls.join(',') : undefined,
        bestelldatum: bestelldatum.slice(0, 16),
        anmerkung: anmerkung.trim() || undefined,
        status: status,
      });
      setSuccess(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Fehler beim Speichern der Bestellung.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setStep(1);
    setSelectedTeilnehmer(null);
    setSelectedGerichte(new Set());
    setAnmerkung('');
    setBestelldatum(nowDatetimeLocal());
    setStatus(DEFAULT_STATUS);
    setSubmitError(null);
    setSuccess(false);
    setShowNewTeilnehmer(false);
    setNewVorname('');
    setNewNachname('');
    setNewBemerkung('');
  }

  // ---- render -----------------------------------------------------------------

  // Success screen
  if (success) {
    const participant = selectedTeilnehmer;
    return (
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col items-center justify-center py-20 gap-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <IconCheck size={32} className="text-primary" stroke={2} />
          </div>
          <div>
            <h2 className="text-2xl font-bold mb-2">Bestellung aufgegeben!</h2>
            <p className="text-muted-foreground text-sm max-w-sm">
              Die Bestellung für{' '}
              <span className="font-semibold text-foreground">
                {participant?.fields.vorname} {participant?.fields.nachname}
              </span>{' '}
              wurde erfolgreich gespeichert.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
            <Button onClick={handleReset} className="flex-1 gap-2">
              <IconPlus size={16} stroke={2} />
              Neue Bestellung
            </Button>
            <a href="#/" className="flex-1">
              <Button variant="outline" className="w-full">
                Zurück zum Dashboard
              </Button>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <IntentWizardShell
      title="Neue Bestellung"
      subtitle="Teilnehmer wählen, Gerichte auswählen und Bestellung aufgeben"
      steps={WIZARD_STEPS}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── Step 1: Teilnehmer wählen ─────────────────────────────────────── */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold mb-1">Teilnehmer wählen</h2>
            <p className="text-sm text-muted-foreground">
              Wähle einen vorhandenen Teilnehmer oder lege einen neuen an.
            </p>
          </div>

          <EntitySelectStep
            items={teilnehmerList.map(t => ({
              id: t.record_id,
              title: `${t.fields.vorname ?? ''} ${t.fields.nachname ?? ''}`.trim(),
              subtitle: t.fields.bemerkung ?? undefined,
              icon: <IconUser size={18} className="text-primary" stroke={2} />,
            }))}
            onSelect={(id) => {
              const found = teilnehmerList.find(t => t.record_id === id) ?? null;
              setSelectedTeilnehmer(found);
              setStep(2);
            }}
            searchPlaceholder="Teilnehmer suchen..."
            emptyText="Keine Teilnehmer gefunden."
            emptyIcon={<IconUser size={32} />}
            createLabel="Neuen Teilnehmer anlegen"
            onCreateNew={() => setShowNewTeilnehmer(true)}
          />

          {/* Inline mini-form for new Teilnehmer */}
          {showNewTeilnehmer && (
            <div className="rounded-2xl border bg-card p-5 space-y-4 shadow-lg">
              <h3 className="font-semibold text-sm">Neuen Teilnehmer anlegen</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Vorname *</label>
                  <input
                    type="text"
                    value={newVorname}
                    onChange={e => setNewVorname(e.target.value)}
                    placeholder="z. B. Maria"
                    className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Nachname *</label>
                  <input
                    type="text"
                    value={newNachname}
                    onChange={e => setNewNachname(e.target.value)}
                    placeholder="z. B. Müller"
                    className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Bemerkung (optional)</label>
                <Textarea
                  value={newBemerkung}
                  onChange={e => setNewBemerkung(e.target.value)}
                  placeholder="Allergien, Hinweise..."
                  rows={2}
                  className="resize-none"
                />
              </div>
              {teilnehmerError && (
                <p className="text-xs text-destructive">{teilnehmerError}</p>
              )}
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowNewTeilnehmer(false);
                    setTeilnehmerError(null);
                  }}
                >
                  Abbrechen
                </Button>
                <Button
                  size="sm"
                  onClick={handleCreateTeilnehmer}
                  disabled={savingTeilnehmer}
                  className="gap-1.5"
                >
                  {savingTeilnehmer ? 'Speichern...' : 'Anlegen'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Step 2: Gerichte auswählen ────────────────────────────────────── */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-lg font-semibold mb-1">Gerichte auswählen</h2>
              <p className="text-sm text-muted-foreground">
                Wähle ein oder mehrere Gerichte für{' '}
                <span className="font-medium text-foreground">
                  {selectedTeilnehmer?.fields.vorname} {selectedTeilnehmer?.fields.nachname}
                </span>
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStep(1)}
              className="gap-1.5 shrink-0"
            >
              <IconArrowLeft size={14} stroke={2} />
              Zurück
            </Button>
          </div>

          {/* Dish tiles grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {speisekarteList.map(dish => {
              const isSelected = selectedGerichte.has(dish.record_id);
              return (
                <button
                  key={dish.record_id}
                  onClick={() => toggleGericht(dish.record_id)}
                  className={`relative text-left rounded-2xl border p-4 transition-all overflow-hidden ${
                    isSelected
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/30'
                      : 'border-border bg-card hover:border-primary/40 hover:bg-accent'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0">
                      <IconCheck size={12} className="text-primary-foreground" stroke={2.5} />
                    </div>
                  )}
                  <div className="flex items-start gap-2 min-w-0 pr-6">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <IconChefHat size={16} className="text-primary" stroke={1.5} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate leading-tight">
                        {dish.fields.gericht_name ?? '—'}
                      </p>
                      {dish.fields.kategorie && (
                        <span className="inline-block text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded mt-0.5">
                          {dish.fields.kategorie.label}
                        </span>
                      )}
                    </div>
                  </div>
                  {dish.fields.beschreibung && (
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2 leading-relaxed">
                      {dish.fields.beschreibung}
                    </p>
                  )}
                  <p className="mt-2 text-sm font-bold text-primary">
                    {formatPrice(dish.fields.preis)}
                  </p>
                </button>
              );
            })}
          </div>

          {speisekarteList.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <IconChefHat size={32} className="mx-auto mb-3 opacity-30" stroke={1.5} />
              <p className="text-sm">Keine Gerichte in der Speisekarte gefunden.</p>
            </div>
          )}

          {/* Live total bar */}
          <div className="sticky bottom-4 z-10">
            <div className="rounded-2xl border bg-card shadow-lg p-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <IconShoppingCart size={18} className="text-primary" stroke={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground leading-tight">Ausgewählt</p>
                  <p className="font-semibold text-sm">
                    {selectedGerichte.size}{' '}
                    {selectedGerichte.size === 1 ? 'Gericht' : 'Gerichte'}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-muted-foreground leading-tight">Gesamt</p>
                <p className="text-lg font-bold text-primary">{formatPrice(totalPrice)}</p>
              </div>
              <Button
                onClick={() => setStep(3)}
                disabled={selectedGerichte.size === 0}
                className="w-full sm:w-auto gap-2"
              >
                Weiter zur Bestätigung
                <IconArrowRight size={16} stroke={2} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Step 3: Bestätigung & Abschluss ──────────────────────────────── */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-lg font-semibold mb-1">Bestätigung</h2>
              <p className="text-sm text-muted-foreground">
                Überprüfe deine Bestellung und schließe sie ab.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStep(2)}
              className="gap-1.5 shrink-0"
            >
              <IconArrowLeft size={14} stroke={2} />
              Zurück
            </Button>
          </div>

          {/* Summary card */}
          <div className="rounded-2xl border bg-card overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b bg-muted/30">
              <div className="flex items-center gap-2">
                <IconUser size={16} className="text-muted-foreground shrink-0" stroke={2} />
                <span className="font-semibold text-sm">
                  {selectedTeilnehmer?.fields.vorname} {selectedTeilnehmer?.fields.nachname}
                </span>
              </div>
            </div>

            <div className="divide-y">
              {selectedDishes.map(dish => (
                <div key={dish.record_id} className="flex items-center justify-between px-5 py-3 gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <IconChefHat size={14} className="text-muted-foreground shrink-0" stroke={1.5} />
                    <span className="text-sm truncate">{dish.fields.gericht_name ?? '—'}</span>
                  </div>
                  <span className="text-sm font-semibold shrink-0">{formatPrice(dish.fields.preis)}</span>
                </div>
              ))}
            </div>

            <div className="px-5 py-3 bg-muted/30 flex items-center justify-between border-t">
              <span className="text-sm font-medium text-muted-foreground">Gesamt</span>
              <span className="text-base font-bold text-primary">{formatPrice(totalPrice)}</span>
            </div>
          </div>

          {/* Form fields */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Bestelldatum &amp; Uhrzeit</label>
              <input
                type="datetime-local"
                value={bestelldatum}
                onChange={e => setBestelldatum(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Status</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {STATUS_OPTIONS.map(opt => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Anmerkung (optional)</label>
              <Textarea
                value={anmerkung}
                onChange={e => setAnmerkung(e.target.value)}
                placeholder="Besondere Wünsche, Hinweise zur Bestellung..."
                rows={3}
                className="resize-none"
              />
            </div>
          </div>

          {submitError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3">
              <p className="text-sm text-destructive">{submitError}</p>
            </div>
          )}

          <Button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full gap-2"
            size="lg"
          >
            {submitting ? (
              'Bestellung wird gespeichert...'
            ) : (
              <>
                <IconCheck size={18} stroke={2} />
                Bestellung aufgeben
              </>
            )}
          </Button>
        </div>
      )}
    </IntentWizardShell>
  );
}
