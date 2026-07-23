import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { IconAlertCircle, IconFlask } from '@tabler/icons-react';
import { useState, useEffect, useRef } from 'react';
import ChatWidget from '@/components/ChatWidget';
import { ActionCodeDrawer } from '@/components/ActionCodeDrawer';
import { ActionInputDialog } from '@/components/ActionInputDialog';
import { ActionsSidebar } from '@/components/ActionsSidebar';
import { IntentsNav } from '@/components/IntentsNav';
import { useActions } from '@/context/ActionsContext';
import { Button } from '@/components/ui/button';
import { VersionCheck } from '@/components/VersionCheck';

const APP_TITLE = 'Gemeinsam Bestellen';
const APP_ID = '6a61f71df02c6f210ee18862';
const APPGROUP_ID = '6a61f73885f227df292095ad';

const IS_EMBED = new URLSearchParams(window.location.search).has('embed') || window.navigator.userAgent.startsWith('LivingAppsMobile');

// Die la-Widgets lesen ihre UI-Sprache aus <html lang>; die statische
// index.html steht auf "en" — die App-Sprache kennt nur der Generator.
// Modul-Top-Level, damit es vor dem ersten Widget-Render gesetzt ist.
document.documentElement.lang = 'de';

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { devMode, setDevMode, betaMode, setBetaMode, inputFormAction, inputFormOptions, submitActionInputs, cancelInputForm } = useActions();
  const [authError, setAuthError] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const dashboardLinkRef = useRef<HTMLElement>(null);
  useEffect(() => { document.title = APP_TITLE; }, []);
  useEffect(() => {
    const handler = () => setAuthError(true);
    window.addEventListener('auth-error', handler);
    return () => window.removeEventListener('auth-error', handler);
  }, []);

  // Mobil startet der Drawer eingeklappt. Das collapsed-Attribut wird
  // imperativ gesetzt (nicht als JSX-Prop), weil die Header-Bar es beim
  // Toggle selbst setzt/entfernt — React darf es nicht zurückerobern.
  useEffect(() => {
    if (drawerRef.current && window.matchMedia('(max-width: 767.98px)').matches) {
      drawerRef.current.setAttribute('collapsed', '');
    }
  }, []);

  // Der Dashboard-Eintrag zeigt per App-Parameter auf genau diese Seite —
  // statt sie neu zu laden (leave-page + location.assign), fangen wir das
  // cancelbare Event ab und wechseln SPA-intern auf die Übersicht.
  useEffect(() => {
    const el = dashboardLinkRef.current;
    if (!el) return;
    const handler = (e: Event) => {
      e.preventDefault();
      navigate('/');
      if (window.matchMedia('(max-width: 767.98px)').matches) {
        el.closest('la-drawer')?.setAttribute('collapsed', '');
      }
    };
    el.addEventListener('dashboard-link:action-request', handler);
    return () => el.removeEventListener('dashboard-link:action-request', handler);
  }, [navigate]);

  // Aktiv-Zustand des Dashboard-Eintrags: la-dashboard-link-widget kennt
  // (anders als la-app-group-nav-widget) kein here-Flag — Widget-Lücke.
  // Wir spiegeln die here-Optik der Nachbarliste über ein zustandsabhängiges
  // Stylesheet im offenen Shadow DOM. Interval-Fallback, weil der Loader
  // asynchron lädt und das Shadow Root beim ersten Render fehlen kann.
  const onDashboard = location.pathname === '/';
  useEffect(() => {
    const apply = () => {
      const sr = dashboardLinkRef.current?.shadowRoot;
      if (!sr) return false;
      let style = sr.querySelector('style[data-here]');
      if (!style) {
        style = document.createElement('style');
        style.setAttribute('data-here', '');
        sr.appendChild(style);
      }
      // #d24601 = text-action-orange-dark der Widget-Library (here-Optik)
      style.textContent = onDashboard
        ? 'a { color: #d24601 !important; font-weight: 500; cursor: default; }'
        : '';
      return true;
    };
    if (apply()) return;
    const timer = window.setInterval(() => { if (apply()) window.clearInterval(timer); }, 250);
    return () => window.clearInterval(timer);
  }, [onDashboard]);

  return (
    <div className="min-h-screen bg-background">
      {!IS_EMBED && (
        <la-header-bar-widget title={APP_TITLE} app-id={APP_ID}>
          {/* app-id auch am Menü selbst: erst mit eigenem App-Kontext zeigt
              es die Einstellungs-Sektion (Benutzerverwaltung, Datenansicht,
              Klar KI, App kopieren, Anleitung, Struktur). */}
          <la-apps-menu-widget slot="widgets" app-id={APP_ID} />
          <la-profile-menu-widget slot="widgets" />
        </la-header-bar-widget>
      )}

      {/* Overlay-Widgets, die Header (Contact) und Profil-Menü (Profil
          bearbeiten / Sicherheit) per document.querySelector suchen und über
          das open-Attribut öffnen — ohne diese Elemente verpuffen die Klicks
          stumm. Bewusst NICHT in den Header geslottet: als Geschwister bleiben
          ihre Modals außerhalb des Header-Stacking-Contexts (z-Leiste). */}
      {!IS_EMBED && (
        <>
          <la-feedback-form-widget />
          <la-user-profile-widget />
          <la-security-widget />
          {/* „Aktuelle App kopieren" im Apps-Menü sucht dieses Overlay per
              querySelector; la-gua-widget (Benutzerverwaltung) erzeugt das
              Menü dagegen selbst. */}
          <la-app-group-copy-widget data-grp-id={APPGROUP_ID} />
        </>
      )}

      {/* Neuer Drawer-Vertrag (Widget-Release 23.07.2026): Auf Desktop ist der
          Drawer eine IN-FLOW-Spalte, die den Content selbst verdrängt — Host
          und Content gehören in eine Flex-Zeile, der Drawer bezieht seine
          Höhe aus der Zeile. Eingeklappt bleibt ein schmaler Streifen mit
          Hover-Peek. Mobil bleibt er ein Fixed-Overlay (verlässt den Flow).
          Das frühere Content-Padding über --la-drawer-rect-width entfällt. */}
      <div className={IS_EMBED ? "" : "flex items-stretch min-h-[calc(100dvh_-_var(--la-header-bar-height,0px))]"}>
      {!IS_EMBED && (
        <la-drawer ref={drawerRef}>
          {/* Darstellung-Umschalter — identisch zur Datenverwaltung: der
              Dashboard-Eintrag (la-dashboard-link-widget) und die App-Liste
              der Gruppe (la-app-group-nav-widget → /gateway-Listenseiten). */}
          <la-nav-section type="secondary" label="Darstellung">
            <la-dashboard-link-widget ref={dashboardLinkRef} app-id={APP_ID} />
            <la-nav-section type="primary" label="Datenverwaltung" icon="IconMenu2">
              <la-app-group-nav-widget group-id={APPGROUP_ID} />
            </la-nav-section>
          </la-nav-section>

          <IntentsNav />

          <ActionsSidebar />

          <div slot="footer" className="py-4 space-y-3">
            <a
              href="/claude/static/lab.html"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconFlask size={16} className="shrink-0" />
              <span>Klar Lab</span>
            </a>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={devMode}
                onChange={e => setDevMode(e.target.checked)}
                className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground">Entwickler</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={betaMode}
                onChange={e => setBetaMode(e.target.checked)}
                className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground">Beta Features</span>
            </label>
            <div className="border-t border-sidebar-border pt-3">
              <VersionCheck />
            </div>
          </div>
        </la-drawer>
      )}

      <div className={IS_EMBED ? "" : "flex-1 min-w-0"}>
        <main className={`max-w-screen-2xl ${IS_EMBED ? "p-2 lg:p-4" : "p-6 lg:p-8"}`}>
          {authError ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
                <IconAlertCircle size={22} className="text-destructive" />
              </div>
              <div className="text-center">
                <h3 className="font-semibold text-foreground mb-1">Du bist nicht angemeldet.</h3>
              </div>
              <Button variant="outline" size="sm" onClick={() => {
                window.location.href = `${window.location.origin}/login.htm?cugCoUrl=${encodeURIComponent(window.location.href)}`;
              }}>Anmelden</Button>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
      </div>

      <ChatWidget />
      <ActionCodeDrawer />

      {inputFormAction && inputFormAction.metadata?.input_schema && (
        <ActionInputDialog
          action={inputFormAction}
          schema={inputFormAction.metadata.input_schema}
          options={inputFormOptions}
          onSubmit={(inputs, files) => submitActionInputs(inputFormAction, inputs, files)}
          onCancel={cancelInputForm}
        />
      )}
    </div>
  );
}
