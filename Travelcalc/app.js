'use strict';
/* TravelCalc v3.0 — Neubau von Grund auf.
   Backend: MatheCoach Google Tabelle (Apps Script Web App).
   Schüler, Stunden und gebuchte Fahrten liegen in der Tabelle.
   Touren, Profile, Orte und Routen liegen lokal (localStorage, travelcalc_*).
   Keine Demo Daten, keine erfundenen Schüler, kein Klartext PIN. */

var API = 'https://script.google.com/macros/s/AKfycbxAn6mhnvX-UF2ZDvNlTbXNGwgz1M4lXZ_oY_D52lTNqwKTtR8x5dhENYinNXTQF3xeiA/exec';
var ADMIN_KEY = '81aeb0ed1c459537e7f4a2148050b726b51e38d10e5984e6efd1454c968335c1';
var PIN_HASH = '6e857327f4143c66bddf083baa349ad84f08ee13ba8a701dffa4f86529631a8c';
var VERSION = '3.0';
var HOME_ADDRESS = 'Talstraße 31, 63322 Rödermark';
var PIN_SESSION_KEY = 'travelcalc_pin_ok';

var LS = {
  profiles: 'travelcalc_profiles_v2',
  activeProfile: 'travelcalc_active_profile_id',
  settings: 'travelcalc_settings_v2',
  tours: 'travelcalc_tours_v2',
  places: 'travelcalc_places_v1',
  routes: 'travelcalc_saved_routes_v1',
  lang: 'travelcalc_language_v1',
  oldTours: 'travelcalc_saved_calculations'
};

var DEFAULT_TIERS = [{ minKm: 20, amount: 10 }, { minKm: 40, amount: 20 }, { minKm: 60, amount: 30 }];

function defaultProfiles() {
  return [
    { id: 'prof-1', name: 'PKW (Standard)', vehicle: 'Kompaktklasse', consumption: 6.2, fuelType: 'e10', costPerKm: 0.30, tieredPricingEnabled: true, tiers: [{ minKm: 20, amount: 10 }, { minKm: 40, amount: 20 }, { minKm: 60, amount: 30 }], isDefault: true },
    { id: 'prof-2', name: 'Diesel Langstrecke', vehicle: 'Kombi/Diesel', consumption: 5.4, fuelType: 'diesel', costPerKm: 0.35, tieredPricingEnabled: true, tiers: [{ minKm: 25, amount: 12 }, { minKm: 50, amount: 25 }], isDefault: true }
  ];
}
function defaultPlaces() {
  return [
    { id: 'place-home', name: 'Zuhause', address: HOME_ADDRESS },
    { id: 'place-office', name: 'Büro / Schule', address: 'Frankfurt am Main' }
  ];
}
function defaultRoutes() {
  return [
    { id: 'route-sample-1', name: 'Zuhause → Büro', customer: 'Eigenfahrt', distance: 18.5, isRoundTrip: true }
  ];
}

/* ---------------- i18n ---------------- */
var I18N = {
  de: {
    calcTitle: 'Rechner', calcSubtitle: 'Strecke, Pauschalen und Kraftstoff. Mit PIN auch eine komplette Stunde buchen.',
    homeTitle: 'TravelCalc', homeSubtitle: 'Stunden buchen, Fahrten im Blick, Abrechnung leicht gemacht.',
    homeMonth: 'Diesen Monat', homeLessons: 'Stunden', homeRevenue: 'Umsatz', homeKm: 'Kilometer', homeTrips: 'Fahrten',
    homeNext: 'Nächste Stunde', homeNoNext: 'Keine Stunde geplant. Buche deine erste Stunde.',
    homeBook: 'Stunde buchen', homeLog: 'Fahrtenbuch ansehen',
    homeEmpty: 'Noch nichts da. Sobald du eine Stunde buchst oder eine Fahrt speicherst, steht sie hier.',
    presetLabel: 'Route laden', presetPlaceholder: 'Route wählen …',
    customerLabel: 'Kunde / Schüler', customerPlaceholder: 'Name eingeben',
    crmActive: 'Schüler aus Datenbank', crmLocked: 'PIN eingeben, um Schüler zu laden.',
    dateLabel: 'Datum', timeLabel: 'Uhrzeit', tourLabel: 'Tour / Anlass', tourPlaceholder: 'z. B. Mathe-Nachhilfe',
    lessonTitle: 'Stunde', lessonLocked: 'PIN eingeben, um Schüler zu laden und eine Stunde zu buchen.',
    lessonPick: 'Schüler oben wählen, um die Stunde zu buchen.',
    lessonReady: 'Stunde wird mit der Fahrt gebucht.',
    durationLabel: 'Dauer (Minuten)', subjectLabel: 'Fach', topicsLabel: 'Themen', topicsPlaceholder: 'z. B. Bruchrechnen',
    locationLabel: 'Ort', locHome: 'Beim Schüler', locOffice: 'Bei mir', locOnline: 'Online',
    distanceLabel: 'Strecke (einfache Fahrt, km)', roundTripLabel: 'Hin- und Rückfahrt',
    distanceOneWay: 'Einfach', distanceRoundTrip: 'Hin- und Rückfahrt',
    routeFinder: 'Routenfinder', startLabel: 'Start', startPlaceholder: 'Startort',
    destLabel: 'Ziel', destPlaceholder: 'Zielort', savedPlaces: 'Gespeicherter Ort',
    gpsBtn: 'GPS', calcRouteBtn: 'Distanz berechnen',
    routeNeedBoth: 'Bitte Start und Ziel eingeben.', routeError: 'Route konnte nicht berechnet werden. Bitte Strecke von Hand eintragen.',
    routeOk: 'Route gefunden', gpsError: 'GPS Position konnte nicht ermittelt werden.', gpsOk: 'GPS Position als Start gesetzt.',
    rateLabel: 'Kilometerpauschale (€/km)', tiersLabel: 'Gestaffelte Entfernungspauschale',
    tierAdd: 'Stufe hinzufügen', tierBannerNone: 'Keine Stufe erreicht.', tierBannerActive: 'Aktiv: Stufe ab {km} km (+{amount})',
    tierFrom: 'Ab', tierAmount: 'Betrag',
    fuelTitle: 'Kraftstoff & Verbrauch', consumptionLabel: 'Verbrauch (L/100 km)', fuelPriceLabel: 'Spritpreis (€/L)',
    fuelHint: 'Spritpreis von Hand eintragen. Es gibt keine Live-Preise mehr in der App.',
    resultTitle: 'Ergebnis', resLessonFee: 'Stundenpreis', resDistance: 'Strecke', resKmCharge: 'Kilometerpauschale',
    resTier: 'Staffelpauschale', resFuel: 'Kraftstoff', resTravelTotal: 'Fahrt gesamt', resLessonTotal: 'Stunde gesamt',
    btnBook: 'Stunde buchen', btnSaveTour: 'Nur Fahrt speichern', btnCopy: 'Kopieren', btnNew: 'Neu',
    needPin: 'Bitte zuerst die PIN eingeben, um eine Stunde zu buchen.',
    needStudent: 'Bitte zuerst einen Schüler aus der Datenbank wählen.',
    needDistance: 'Bitte zuerst eine Strecke größer als 0 km eingeben.',
    bookedOk: 'Stunde gebucht und Fahrt gespeichert.', savedOk: 'Fahrt gespeichert.', copiedOk: 'Zusammenfassung kopiert.',
    resetOk: 'Rechner zurückgesetzt.', studentSavedDistance: 'Strecke beim Schüler gespeichert.',
    accTitle: 'Fahrtenbuch', accSubtitle: 'Monatsordner, Statistiken und Belege',
    btnPrint: 'Bericht drucken', allTours: 'Alle Touren', noTours: 'Keine Fahrten in dieser Auswahl.',
    kpiDistance: 'Strecke', kpiTrips: 'Fahrten', kpiTotal: 'Gesamtbetrag', kpiAvg: 'Ø pro Fahrt',
    kpiFlat: 'Pauschalen', kpiFuel: 'Kraftstoff', kpiLiters: 'Liter',
    searchPlaceholder: 'Suchen: Kunde, Tour, Fahrzeug', sortLabel: 'Sortierung',
    sortNewest: 'Neueste zuerst', sortOldest: 'Älteste zuerst', sortHighest: 'Höchster Betrag',
    sortLowest: 'Niedrigster Betrag', sortCustomer: 'Kunde A–Z',
    tourPrint: 'Beleg', tourLoad: 'In Rechner', tourEdit: 'Bearbeiten', tourDelete: 'Löschen',
    deleteConfirm: 'Diese Fahrt wirklich löschen?', tierBadge: 'Staffel',
    lessonLine: 'Stunde', roundTripShort: 'Hin & Rück',
    reportTitle: 'Fahrtkosten- & Reisekostennachweis', reportPeriod: 'Abrechnungszeitraum', reportCreated: 'Erstellt am',
    reportDriver: 'Fahrer/in', reportAccounting: 'Buchhaltung', receiptTitle: 'Fahrtbeleg',
    placesTitle: 'Orte & Routen', placesSubtitle: 'Häufige Orte und Standardstrecken',
    placesHeading: 'Häufige Orte', placeAdd: 'Ort hinzufügen', placeName: 'Name', placeAddress: 'Adresse / Ort',
    placeEdit: 'Bearbeiten', placeDelete: 'Löschen', setAsStart: 'Als Start', setAsDest: 'Als Ziel',
    routesHeading: 'Standard-Routen', routeAdd: 'Route hinzufügen', routeName: 'Routenname',
    routeCustomer: 'Kunde', routeDistance: 'Strecke (einfache Fahrt, km)',
    routeLoad: 'Laden', routeEdit: 'Bearbeiten', routeDelete: 'Löschen',
    profilesTitle: 'Fahrzeuge', profilesSubtitle: 'Verbrauch, Kilometerpauschalen und Staffeln pro Fahrzeug',
    profileAdd: 'Fahrzeug hinzufügen', profileName: 'Profilname', profileVehicle: 'Fahrzeug / Modell',
    profileFuel: 'Kraftstoffart', profileActive: 'Aktiv', profileSelect: 'Wählen',
    profileEdit: 'Bearbeiten', profileDelete: 'Löschen', deleteLastProfile: 'Das letzte Fahrzeug kann nicht gelöscht werden.',
    settingsTitle: 'Optionen', settingsSubtitle: 'Währung, Kraftstoffsorte und Datensicherung',
    currencyLabel: 'Währung (nur Anzeige)', fuelTypeLabel: 'Kraftstoffsorte',
    backupTitle: 'Datensicherung', backupHint: 'Sichert Fahrzeug-Profile, Touren, Orte und Routen als JSON. Schüler und Stunden liegen in der MatheCoach Tabelle und sind hier nicht enthalten.',
    backupDownload: 'Backup herunterladen', backupImport: 'Backup einspielen',
    backupOk: 'Backup heruntergeladen.', importOk: 'Backup eingespielt.', importError: 'Diese Datei konnte nicht als Backup gelesen werden.',
    resetTitle: 'Zurücksetzen', resetHint: 'Löscht nur die TravelCalc Daten auf diesem Gerät. Schüler und Stunden in der MatheCoach Tabelle bleiben erhalten.',
    resetBtn: 'Alle TravelCalc Daten löschen', resetConfirm: 'Wirklich alle TravelCalc Daten auf diesem Gerät löschen? Schüler und Stunden in der Tabelle bleiben erhalten.',
    resetDone: 'TravelCalc Daten gelöscht.', appInfo: 'App-Info',
    crmDataNote: 'Schülerdaten, Stunden und Fahrten aus gebuchten Stunden liegen in der MatheCoach Google Tabelle und sind auf allen Geräten abrufbar.',
    pinTitle: 'Schülerdaten freischalten', pinHint: 'Gleiche PIN wie in der MatheCoach Verwaltung. Danach sind Schülerliste und Stunde buchen freigeschaltet, bis der Tab geschlossen wird.',
    pinWrong: 'PIN falsch. Bitte erneut versuchen.', pinOk: 'Freischalten', pinLogout: 'Schülerdaten sperren',
    cancel: 'Abbrechen', save: 'Speichern', editTourTitle: 'Tour bearbeiten',
    navHome: 'Start', navCalc: 'Rechner', navAccounting: 'Fahrtenbuch', navRoutes: 'Orte & Routen', navProfiles: 'Fahrzeuge', navSettings: 'Optionen',
    loadError: 'Daten konnten nicht geladen werden.', saveError: 'Speichern fehlgeschlagen. Bitte erneut versuchen.',
    monthAll: 'Alle Touren'
  },
  en: {
    calcTitle: 'Calculator', calcSubtitle: 'Distance, flat rates and fuel. With PIN you can also book a complete lesson.',
    homeTitle: 'TravelCalc', homeSubtitle: 'Book lessons, track trips, billing made easy.',
    homeMonth: 'This month', homeLessons: 'Lessons', homeRevenue: 'Revenue', homeKm: 'Kilometres', homeTrips: 'Trips',
    homeNext: 'Next lesson', homeNoNext: 'No lesson planned. Book your first lesson.',
    homeBook: 'Book a lesson', homeLog: 'View trip log',
    homeEmpty: 'Nothing here yet. Once you book a lesson or save a trip, it shows up here.',
    presetLabel: 'Load route', presetPlaceholder: 'Choose a route …',
    customerLabel: 'Customer / Student', customerPlaceholder: 'Enter a name',
    crmActive: 'Student from database', crmLocked: 'Enter the PIN to load students.',
    dateLabel: 'Date', timeLabel: 'Time', tourLabel: 'Trip / Purpose', tourPlaceholder: 'e.g. Maths tutoring',
    lessonTitle: 'Lesson', lessonLocked: 'Enter the PIN to load students and book a lesson.',
    lessonPick: 'Choose a student above to book the lesson.',
    lessonReady: 'The lesson will be booked together with the trip.',
    durationLabel: 'Duration (minutes)', subjectLabel: 'Subject', topicsLabel: 'Topics', topicsPlaceholder: 'e.g. fractions',
    locationLabel: 'Location', locHome: 'At student', locOffice: 'At my place', locOnline: 'Online',
    distanceLabel: 'Distance (one way, km)', roundTripLabel: 'Round trip',
    distanceOneWay: 'One way', distanceRoundTrip: 'Round trip',
    routeFinder: 'Route finder', startLabel: 'Start', startPlaceholder: 'Start location',
    destLabel: 'Destination', destPlaceholder: 'Destination', savedPlaces: 'Saved place',
    gpsBtn: 'GPS', calcRouteBtn: 'Calculate distance',
    routeNeedBoth: 'Please enter start and destination.', routeError: 'Route could not be calculated. Please enter the distance manually.',
    routeOk: 'Route found', gpsError: 'GPS position could not be determined.', gpsOk: 'GPS position set as start.',
    rateLabel: 'Per-km rate (€/km)', tiersLabel: 'Tiered distance flat rate',
    tierAdd: 'Add tier', tierBannerNone: 'No tier reached.', tierBannerActive: 'Active: tier from {km} km (+{amount})',
    tierFrom: 'From', tierAmount: 'Amount',
    fuelTitle: 'Fuel & consumption', consumptionLabel: 'Consumption (L/100 km)', fuelPriceLabel: 'Fuel price (€/L)',
    fuelHint: 'Enter the fuel price manually. There are no live prices in the app anymore.',
    resultTitle: 'Result', resLessonFee: 'Lesson fee', resDistance: 'Distance', resKmCharge: 'Per-km charge',
    resTier: 'Tier flat rate', resFuel: 'Fuel', resTravelTotal: 'Trip total', resLessonTotal: 'Lesson total',
    btnBook: 'Book lesson', btnSaveTour: 'Save trip only', btnCopy: 'Copy', btnNew: 'New',
    needPin: 'Please enter the PIN first to book a lesson.',
    needStudent: 'Please choose a student from the database first.',
    needDistance: 'Please enter a distance greater than 0 km first.',
    bookedOk: 'Lesson booked and trip saved.', savedOk: 'Trip saved.', copiedOk: 'Summary copied.',
    resetOk: 'Calculator reset.', studentSavedDistance: 'Distance saved for the student.',
    accTitle: 'Trip log', accSubtitle: 'Monthly folders, statistics and receipts',
    btnPrint: 'Print report', allTours: 'All trips', noTours: 'No trips in this selection.',
    kpiDistance: 'Distance', kpiTrips: 'Trips', kpiTotal: 'Total amount', kpiAvg: 'Avg per trip',
    kpiFlat: 'Flat rates', kpiFuel: 'Fuel', kpiLiters: 'Litres',
    searchPlaceholder: 'Search: customer, trip, vehicle', sortLabel: 'Sort order',
    sortNewest: 'Newest first', sortOldest: 'Oldest first', sortHighest: 'Highest amount',
    sortLowest: 'Lowest amount', sortCustomer: 'Customer A–Z',
    tourPrint: 'Receipt', tourLoad: 'Load', tourEdit: 'Edit', tourDelete: 'Delete',
    deleteConfirm: 'Really delete this trip?', tierBadge: 'Tier',
    lessonLine: 'Lesson', roundTripShort: 'Round trip',
    reportTitle: 'Travel cost statement', reportPeriod: 'Billing period', reportCreated: 'Created on',
    reportDriver: 'Driver', reportAccounting: 'Accounting', receiptTitle: 'Trip receipt',
    placesTitle: 'Places & routes', placesSubtitle: 'Frequent places and standard routes',
    placesHeading: 'Frequent places', placeAdd: 'Add place', placeName: 'Name', placeAddress: 'Address / place',
    placeEdit: 'Edit', placeDelete: 'Delete', setAsStart: 'As start', setAsDest: 'As destination',
    routesHeading: 'Standard routes', routeAdd: 'Add route', routeName: 'Route name',
    routeCustomer: 'Customer', routeDistance: 'Distance (one way, km)',
    routeLoad: 'Load', routeEdit: 'Edit', routeDelete: 'Delete',
    profilesTitle: 'Vehicles', profilesSubtitle: 'Consumption, per-km rates and tiers per vehicle',
    profileAdd: 'Add vehicle', profileName: 'Profile name', profileVehicle: 'Vehicle / model',
    profileFuel: 'Fuel type', profileActive: 'Active', profileSelect: 'Select',
    profileEdit: 'Edit', profileDelete: 'Delete', deleteLastProfile: 'The last vehicle cannot be deleted.',
    settingsTitle: 'Options', settingsSubtitle: 'Currency, fuel type and data backup',
    currencyLabel: 'Currency (display only)', fuelTypeLabel: 'Fuel type',
    backupTitle: 'Data backup', backupHint: 'Backs up vehicle profiles, trips, places and routes as JSON. Students and lessons live in the MatheCoach sheet and are not included here.',
    backupDownload: 'Download backup', backupImport: 'Import backup',
    backupOk: 'Backup downloaded.', importOk: 'Backup imported.', importError: 'This file could not be read as a backup.',
    resetTitle: 'Reset', resetHint: 'Deletes only the TravelCalc data on this device. Students and lessons in the MatheCoach sheet stay untouched.',
    resetBtn: 'Delete all TravelCalc data', resetConfirm: 'Really delete all TravelCalc data on this device? Students and lessons in the sheet stay untouched.',
    resetDone: 'TravelCalc data deleted.', appInfo: 'App info',
    crmDataNote: 'Student data, lessons and trips from booked lessons live in the MatheCoach Google Sheet and are available on all devices.',
    pinTitle: 'Unlock student data', pinHint: 'Same PIN as in the MatheCoach admin. Afterwards the student list and lesson booking stay unlocked until the tab is closed.',
    pinWrong: 'Wrong PIN. Please try again.', pinOk: 'Unlock', pinLogout: 'Lock student data',
    cancel: 'Cancel', save: 'Save', editTourTitle: 'Edit trip',
    navHome: 'Home', navCalc: 'Calculator', navAccounting: 'Trip log', navRoutes: 'Places & routes', navProfiles: 'Vehicles', navSettings: 'Options',
    loadError: 'Data could not be loaded.', saveError: 'Saving failed. Please try again.',
    monthAll: 'All trips'
  }
};

var MONTH_NAMES = {
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
};

/* ---------------- State ---------------- */
var state = {
  lang: 'de',
  profiles: [],
  activeProfileId: null,
  settings: { currency: '€', defaultFuelType: 'e10' },
  tours: [],
  places: [],
  routes: [],
  students: [],
  unlocked: false,
  selectedStudent: null,
  distanceSource: 'manual',
  routeStart: null,
  routeDest: null,
  accMonth: '',
  accCustomer: '',
  accSearch: '',
  accSort: 'newest',
  pendingStudentId: null
};

/* ---------------- Helpers ---------------- */
function $(id) { return document.getElementById(id); }
function t(key) { return (I18N[state.lang] && I18N[state.lang][key]) || I18N.de[key] || key; }
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function num(v, def) { var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? (def || 0) : n; }
function round2(n) { return Math.round(n * 100) / 100; }
function uid(prefix) { return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function monthKeyOf(dateStr) { return String(dateStr || '').slice(0, 7); }
function fmtMoney(n) {
  var locale = state.lang === 'de' ? 'de-DE' : 'en-GB';
  return Number(n || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + state.settings.currency;
}
function fmtNum(n, digits) {
  var locale = state.lang === 'de' ? 'de-DE' : 'en-GB';
  return Number(n || 0).toLocaleString(locale, { minimumFractionDigits: digits === undefined ? 1 : digits, maximumFractionDigits: digits === undefined ? 1 : digits });
}
function fmtDate(iso) {
  var s = String(iso || '');
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s;
  if (state.lang === 'de') return m[3] + '.' + m[2] + '.' + m[1];
  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[parseInt(m[2], 10) - 1] + ' ' + parseInt(m[3], 10) + ', ' + m[1];
}
function monthLabel(ym) {
  var parts = String(ym).split('-');
  var idx = parseInt(parts[1], 10) - 1;
  return (MONTH_NAMES[state.lang][idx] || '') + ' ' + parts[0];
}
function toast(msg, isError) {
  var el = $('toast');
  el.textContent = msg;
  el.classList.toggle('error', !!isError);
  el.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(function () { el.hidden = true; }, 3200);
}

/* ---------------- Storage ---------------- */
function loadJSON(key, fallback) {
  try {
    var raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (e) { return fallback; }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}
function loadAll() {
  state.profiles = loadJSON(LS.profiles, null);
  if (!Array.isArray(state.profiles) || !state.profiles.length) state.profiles = defaultProfiles();
  state.activeProfileId = localStorage.getItem(LS.activeProfile) || state.profiles[0].id;
  if (!state.profiles.some(function (p) { return p.id === state.activeProfileId; })) state.activeProfileId = state.profiles[0].id;
  var s = loadJSON(LS.settings, null);
  state.settings = Object.assign({ currency: '€', defaultFuelType: 'e10' }, s || {});
  state.tours = loadJSON(LS.tours, null);
  if (!Array.isArray(state.tours)) {
    state.tours = migrateOldTours();
  }
  state.places = loadJSON(LS.places, null);
  if (!Array.isArray(state.places) || !state.places.length) state.places = defaultPlaces();
  state.routes = loadJSON(LS.routes, null);
  if (!Array.isArray(state.routes) || !state.routes.length) state.routes = defaultRoutes();
  state.lang = localStorage.getItem(LS.lang) || 'de';
  if (state.lang !== 'de' && state.lang !== 'en') state.lang = 'de';
}
function migrateOldTours() {
  var old = loadJSON(LS.oldTours, null);
  if (!Array.isArray(old)) return [];
  return old.map(function (o) {
    return {
      id: o.id || uid('tour'), customer: o.customer || '', name: o.name || '',
      date: o.date || todayISO(), monthKey: monthKeyOf(o.date || todayISO()),
      distanceRaw: num(o.distanceRaw, 0), isRoundTrip: !!o.isRoundTrip,
      effectiveDistance: num(o.effectiveDistance, 0), costPerKm: num(o.costPerKm, 0),
      consumption: num(o.consumption, 0), fuelPrice: num(o.fuelPrice, 0),
      fuelLiters: num(o.fuelLiters, 0), kmCharge: num(o.kmCharge, 0),
      tieredPricingEnabled: o.tieredPricingEnabled !== false,
      appliedTier: o.appliedTier || null, flatSurcharge: num(o.flatSurcharge, 0),
      fuelCost: num(o.fuelCost, 0), totalCost: num(o.totalCost, 0),
      cur: o.cur || '€', profileName: o.profileName || '',
      createdAt: o.createdAt || new Date().toISOString(),
      sessionId: '', crmTripId: '', studentId: '', studentName: '',
      sessionFee: 0, lessonTotal: 0, sessTime: '', sessDuration: 90,
      sessSubject: '', sessTopics: '', sessLocation: 'home', origin: '', destination: ''
    };
  });
}
function saveAll() {
  saveJSON(LS.profiles, state.profiles);
  try { localStorage.setItem(LS.activeProfile, state.activeProfileId); } catch (e) {}
  saveJSON(LS.settings, state.settings);
  saveJSON(LS.tours, state.tours);
  saveJSON(LS.places, state.places);
  saveJSON(LS.routes, state.routes);
  try { localStorage.setItem(LS.lang, state.lang); } catch (e) {}
}
function activeProfile() {
  return state.profiles.find(function (p) { return p.id === state.activeProfileId; }) || state.profiles[0];
}
function profileByName(name) {
  return state.profiles.find(function (p) { return p.name === name; }) || activeProfile();
}
function defaultFuelPrice(fuelType) {
  return fuelType === 'diesel' ? 1.639 : 1.729;
}

/* ---------------- Backend ---------------- */
function apiGet(action, params) {
  var q = new URLSearchParams({ action: action, key: ADMIN_KEY });
  if (params) Object.keys(params).forEach(function (k) { if (params[k] !== undefined && params[k] !== null && params[k] !== '') q.set(k, params[k]); });
  return fetch(API + '?' + q.toString()).then(function (r) { return r.json(); });
}
function apiPost(params) {
  var body = new URLSearchParams({ key: ADMIN_KEY });
  Object.keys(params).forEach(function (k) { if (params[k] !== undefined && params[k] !== null) body.set(k, String(params[k])); });
  return fetch(API, { method: 'POST', body: body }).then(function (r) { return r.json(); });
}
function sha256Hex(text) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (hash) {
    return Array.from(new Uint8Array(hash)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  });
}

/* ---------------- Sprache / Ansichten ---------------- */
function applyLanguage() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
  });
  $('langDe').classList.toggle('active', state.lang === 'de');
  $('langEn').classList.toggle('active', state.lang === 'en');
  renderAll();
}
function setLanguage(lang) {
  state.lang = lang;
  try { localStorage.setItem(LS.lang, lang); } catch (e) {}
  applyLanguage();
}
function showView(name) {
  document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
  document.querySelectorAll('.bottom-nav-item').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === name); });
  window.scrollTo(0, 0);
  if (name === 'home') renderHome();
  if (name === 'accounting') renderAccounting();
  if (name === 'routes') renderPlacesRoutes();
  if (name === 'profiles') renderProfiles();
}

/* ---------------- Startseite ---------------- */
function renderHome() {
  var mk = monthKeyOf(todayISO());
  var list = state.tours.filter(function (x) { return x.monthKey === mk; });
  var lessons = 0, revenue = 0, km = 0;
  list.forEach(function (x) {
    km += num(x.effectiveDistance, 0);
    if (x.sessionId) {
      lessons++;
      revenue += num(x.lessonTotal, num(x.totalCost, 0) + num(x.sessionFee, 0));
    }
  });
  var cards = [
    [t('homeLessons'), String(lessons), list.length + ' ' + t('homeTrips')],
    [t('homeRevenue'), fmtMoney(revenue), ''],
    [t('homeKm'), fmtNum(km) + ' km', ''],
    [t('homeTrips'), String(list.length), '']
  ];
  var grid = $('homeKpiGrid');
  grid.innerHTML = '';
  cards.forEach(function (c) {
    var div = document.createElement('div');
    div.className = 'kpi';
    var l = document.createElement('div'); l.className = 'kpi-label'; l.textContent = c[0];
    var v = document.createElement('div'); v.className = 'kpi-value'; v.textContent = c[1];
    var s = document.createElement('div'); s.className = 'kpi-sub'; s.textContent = c[2];
    div.appendChild(l); div.appendChild(v); div.appendChild(s);
    grid.appendChild(div);
  });
  $('homeEmpty').hidden = list.length > 0;
  var today = todayISO();
  var upcoming = state.tours.filter(function (x) { return x.sessionId && x.date >= today; });
  upcoming.sort(function (a, b) { return (a.date + ' ' + (a.sessTime || '')).localeCompare(b.date + ' ' + (b.sessTime || '')); });
  var next = upcoming[0];
  $('homeNextText').textContent = next
    ? fmtDate(next.date) + ' · ' + (next.sessTime || '') + ' · ' + (next.studentName || next.customer) + (next.sessSubject ? ' · ' + next.sessSubject : '')
    : t('homeNoNext');
}

/* ---------------- Rechner ---------------- */
function calcInputs() {
  return {
    oneWay: num($('inputDistance').value, 0),
    roundTrip: $('roundTripToggle').checked,
    rate: num($('inputRate').value, 0),
    tiersEnabled: $('tierToggle').checked,
    tiers: currentTiers(),
    consumption: num($('inputConsumption').value, 0),
    fuelPrice: num($('inputFuelPrice').value, 0),
    duration: num($('inputDuration').value, 90)
  };
}
function currentTiers() {
  var rows = document.querySelectorAll('#tiersList .tier-row');
  var out = [];
  rows.forEach(function (row) {
    var minKm = num(row.querySelector('.tier-min').value, 0);
    var amount = num(row.querySelector('.tier-amount').value, 0);
    out.push({ minKm: minKm, amount: amount });
  });
  out.sort(function (a, b) { return a.minKm - b.minKm; });
  return out;
}
function compute() {
  var inp = calcInputs();
  var effective = inp.roundTrip ? inp.oneWay * 2 : inp.oneWay;
  var kmCharge = round2(effective * inp.rate);
  var appliedTier = null;
  var flat = 0;
  if (inp.tiersEnabled) {
    inp.tiers.forEach(function (tier) {
      if (effective >= tier.minKm && (!appliedTier || tier.minKm > appliedTier.minKm)) appliedTier = tier;
    });
    flat = appliedTier ? appliedTier.amount : 0;
  }
  var liters = round2(effective / 100 * inp.consumption);
  var fuelCost = round2(liters * inp.fuelPrice);
  var travelTotal = round2(kmCharge + flat + fuelCost);
  var lessonFee = 0;
  if (state.selectedStudent) {
    var rate = num(state.selectedStudent.rate, 30);
    lessonFee = round2(rate / 90 * inp.duration);
  }
  return {
    oneWay: inp.oneWay, effective: round2(effective), kmCharge: kmCharge,
    appliedTier: appliedTier, flatSurcharge: round2(flat), liters: liters,
    fuelCost: fuelCost, travelTotal: travelTotal, lessonFee: lessonFee,
    grandTotal: round2(travelTotal + lessonFee), rate: inp.rate,
    consumption: inp.consumption, fuelPrice: inp.fuelPrice,
    tiersEnabled: inp.tiersEnabled, duration: inp.duration
  };
}
function renderCalc() {
  var c = compute();
  var effLabel = c.effective;
  $('distanceBadge').textContent = ($('roundTripToggle').checked ? t('distanceRoundTrip') : t('distanceOneWay')) + ': ' + fmtNum(c.oneWay) + ' km' + ($('roundTripToggle').checked ? ' × 2 = ' + fmtNum(c.effective) + ' km' : '');
  $('resDistance').textContent = fmtNum(c.effective) + ' km';
  $('resKmCharge').textContent = fmtMoney(c.kmCharge);
  $('resTier').textContent = fmtMoney(c.flatSurcharge);
  $('resFuel').textContent = fmtMoney(c.fuelCost) + ' (' + fmtNum(c.liters, 1) + ' L)';
  $('resTravelTotal').textContent = fmtMoney(c.travelTotal);
  var hasLesson = !!state.selectedStudent;
  $('rowLessonFee').hidden = !hasLesson;
  $('rowLessonTotal').hidden = !hasLesson;
  if (hasLesson) {
    $('resLessonFee').textContent = fmtMoney(c.lessonFee);
    $('resLessonTotal').textContent = fmtMoney(c.grandTotal);
  }
  if (c.appliedTier) {
    $('tierBanner').textContent = t('tierBannerActive').replace('{km}', fmtNum(c.appliedTier.minKm, 0)).replace('{amount}', fmtMoney(c.appliedTier.amount));
  } else {
    $('tierBanner').textContent = t('tierBannerNone');
  }
  renderLessonHint();
}
function renderLessonHint() {
  var hint = $('lessonHint');
  if (!state.unlocked) hint.textContent = t('lessonLocked');
  else if (!state.selectedStudent) hint.textContent = t('lessonPick');
  else hint.textContent = t('lessonReady');
}
function renderTiers(tiers) {
  var list = $('tiersList');
  list.innerHTML = '';
  tiers.forEach(function (tier, idx) {
    var row = document.createElement('div');
    row.className = 'tier-row';
    var minInput = document.createElement('input');
    minInput.type = 'number'; minInput.min = '0'; minInput.step = '1'; minInput.inputMode = 'decimal';
    minInput.className = 'input tier-min'; minInput.value = tier.minKm; minInput.setAttribute('aria-label', t('tierFrom') + ' km');
    minInput.addEventListener('change', onTierChange);
    var x = document.createElement('span');
    x.className = 'tier-x'; x.textContent = 'km →';
    var amtInput = document.createElement('input');
    amtInput.type = 'number'; amtInput.min = '0'; amtInput.step = '0.5'; amtInput.inputMode = 'decimal';
    amtInput.className = 'input tier-amount'; amtInput.value = tier.amount; amtInput.setAttribute('aria-label', t('tierAmount') + ' €');
    amtInput.addEventListener('change', onTierChange);
    var eur = document.createElement('span');
    eur.className = 'tier-x'; eur.textContent = state.settings.currency;
    var del = document.createElement('button');
    del.type = 'button'; del.className = 'tier-del'; del.textContent = '×';
    del.setAttribute('aria-label', t('tourDelete'));
    del.addEventListener('click', function () {
      var rows = document.querySelectorAll('#tiersList .tier-row');
      if (rows.length <= 1) return;
      row.remove();
      onTierChange();
    });
    row.appendChild(minInput); row.appendChild(x); row.appendChild(amtInput); row.appendChild(eur); row.appendChild(del);
    list.appendChild(row);
  });
}
function onTierChange() {
  var tiers = currentTiers();
  var prof = activeProfile();
  prof.tiers = tiers;
  saveJSON(LS.profiles, state.profiles);
  renderCalc();
}
function applyProfileToCalc(profile) {
  $('inputRate').value = profile.costPerKm;
  $('tierToggle').checked = profile.tieredPricingEnabled !== false;
  renderTiers(profile.tiers && profile.tiers.length ? profile.tiers : DEFAULT_TIERS.slice());
  $('inputConsumption').value = profile.consumption;
  if (!$('inputFuelPrice').value) $('inputFuelPrice').value = defaultFuelPrice(profile.fuelType);
  $('profileBadge').textContent = profile.name;
  renderCalc();
}
function renderPreset() {
  var sel = $('calcPreset');
  var current = sel.value;
  sel.innerHTML = '';
  var opt0 = document.createElement('option');
  opt0.value = ''; opt0.textContent = t('presetPlaceholder');
  sel.appendChild(opt0);
  state.routes.forEach(function (r) {
    var opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.name + ' (' + fmtNum(r.distance) + ' km)';
    sel.appendChild(opt);
  });
  sel.value = current;
}
function renderPlaceSelects() {
  [['startPlaceSelect', 'inputStart'], ['destPlaceSelect', 'inputDest']].forEach(function (pair) {
    var sel = $(pair[0]);
    sel.innerHTML = '';
    var opt0 = document.createElement('option');
    opt0.value = ''; opt0.textContent = t('savedPlaces');
    sel.appendChild(opt0);
    state.places.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.address;
      opt.textContent = p.name + ' — ' + p.address;
      sel.appendChild(opt);
    });
  });
}
function loadRouteIntoCalc(route) {
  $('inputCustomer').value = route.customer || '';
  $('inputTourName').value = route.customer && route.customer !== 'Eigenfahrt' ? 'Mathe-Nachhilfe ' + route.customer : route.name;
  $('inputDistance').value = route.distance;
  $('roundTripToggle').checked = !!route.isRoundTrip;
  state.distanceSource = 'route';
  state.selectedStudent = null;
  updateCrmBadge();
  renderCalc();
}
function resetCalc() {
  $('inputCustomer').value = '';
  $('inputTourName').value = '';
  $('inputDistance').value = '';
  $('inputDate').value = todayISO();
  $('inputTime').value = '16:00';
  $('inputDuration').value = 90;
  $('inputSubject').value = 'Mathe';
  $('inputTopics').value = '';
  $('inputLocation').value = 'home';
  $('inputStart').value = '';
  $('inputDest').value = '';
  $('routeStatus').textContent = '';
  $('roundTripToggle').checked = true;
  state.selectedStudent = null;
  state.distanceSource = 'manual';
  state.routeStart = null;
  state.routeDest = null;
  updateCrmBadge();
  applyProfileToCalc(activeProfile());
  toast(t('resetOk'));
}

/* ---------------- Live Routing (Nominatim + OSRM, keine Keys) ---------------- */
function geocode(query) {
  var url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(query);
  return fetch(url).then(function (r) { return r.json(); }).then(function (arr) {
    if (!arr || !arr.length) throw new Error('not found');
    return { lat: parseFloat(arr[0].lat), lon: parseFloat(arr[0].lon), name: arr[0].display_name };
  });
}
function calcRoute() {
  var start = $('inputStart').value.trim();
  var dest = $('inputDest').value.trim();
  if (!start || !dest) { toast(t('routeNeedBoth'), true); return; }
  $('routeStatus').textContent = '…';
  Promise.all([geocode(start), geocode(dest)]).then(function (pts) {
    state.routeStart = pts[0];
    state.routeDest = pts[1];
    var url = 'https://router.project-osrm.org/route/v1/driving/' + pts[0].lon + ',' + pts[0].lat + ';' + pts[1].lon + ',' + pts[1].lat + '?overview=false';
    return fetch(url).then(function (r) { return r.json(); });
  }).then(function (data) {
    if (!data.routes || !data.routes.length) throw new Error('no route');
    var km = round2(data.routes[0].distance / 1000);
    $('inputDistance').value = km;
    state.distanceSource = 'live';
    $('routeStatus').textContent = t('routeOk') + ': ' + fmtNum(km) + ' km';
    renderCalc();
  }).catch(function () {
    $('routeStatus').textContent = '';
    toast(t('routeError'), true);
  });
}
function gpsStart() {
  if (!navigator.geolocation) { toast(t('gpsError'), true); return; }
  navigator.geolocation.getCurrentPosition(function (pos) {
    var lat = pos.coords.latitude, lon = pos.coords.longitude;
    state.routeStart = { lat: lat, lon: lon, name: '' };
    fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lon)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var label = '';
        if (data && data.address) {
          var a = data.address;
          label = [a.road, a.house_number, a.city || a.town || a.village, a.postcode].filter(Boolean).join(' ');
        }
        $('inputStart').value = label || (lat.toFixed(5) + ', ' + lon.toFixed(5));
        toast(t('gpsOk'));
      })
      .catch(function () {
        $('inputStart').value = lat.toFixed(5) + ', ' + lon.toFixed(5);
        toast(t('gpsOk'));
      });
  }, function () {
    toast(t('gpsError'), true);
  }, { timeout: 8000 });
}

/* ---------------- PIN + Schüler ---------------- */
function isUnlocked() {
  try { return sessionStorage.getItem(PIN_SESSION_KEY) === 'ok'; } catch (e) { return false; }
}
function openPinModal() {
  $('pinError').hidden = true;
  $('pinInput').value = '';
  $('pinLogout').hidden = !state.unlocked;
  $('pinModal').hidden = false;
  $('pinInput').focus();
}
function closePinModal() { $('pinModal').hidden = true; }
function unlockWithPin(pin) {
  return sha256Hex(pin).then(function (hash) {
    if (hash !== PIN_HASH) return false;
    try { sessionStorage.setItem(PIN_SESSION_KEY, 'ok'); } catch (e) {}
    state.unlocked = true;
    $('pinBtn').classList.add('unlocked');
    $('pinBtn').textContent = '✓ ' + t('crmActive');
    return loadStudents().then(function () { return true; });
  });
}
function lockStudents() {
  try { sessionStorage.removeItem(PIN_SESSION_KEY); } catch (e) {}
  state.unlocked = false;
  state.students = [];
  state.selectedStudent = null;
  $('pinBtn').classList.remove('unlocked');
  $('pinBtn').textContent = 'PIN';
  renderCrmPills();
  updateCrmBadge();
  renderCalc();
}
function loadStudents() {
  return apiGet('students', { active: '1' }).then(function (data) {
    state.students = (data && data.ok) ? (data.students || []) : [];
    renderCrmPills();
    if (state.pendingStudentId) {
      var id = state.pendingStudentId;
      state.pendingStudentId = null;
      var s = state.students.find(function (x) { return String(x.id) === String(id); });
      if (s) selectStudent(s);
    }
  }).catch(function () {
    state.students = [];
    renderCrmPills();
    toast(t('loadError'), true);
  });
}
function renderCrmPills() {
  var box = $('crmPills');
  box.innerHTML = '';
  if (!state.unlocked) {
    $('crmHint').textContent = t('crmLocked');
    return;
  }
  $('crmHint').textContent = '';
  state.students.slice(0, 5).forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill' + (state.selectedStudent && state.selectedStudent.id === s.id ? ' active' : '');
    b.textContent = s.name;
    b.addEventListener('click', function () { selectStudent(s); });
    box.appendChild(b);
  });
}
function updateCrmBadge() {
  $('crmBadge').hidden = !state.selectedStudent;
  renderCrmPills();
}
function selectStudent(s) {
  state.selectedStudent = s;
  $('inputCustomer').value = s.name;
  $('inputTourName').value = 'Mathe-Nachhilfe ' + s.name;
  if (s.address) $('inputDest').value = s.address;
  if (num(s.distanceKm, 0) > 0) {
    $('inputDistance').value = num(s.distanceKm, 0);
    state.distanceSource = 'student';
  }
  if (s.preferredLocation) $('inputLocation').value = s.preferredLocation;
  if (s.subject) $('inputSubject').value = s.subject;
  hideSuggestions();
  updateCrmBadge();
  renderCalc();
}
function renderSuggestions() {
  var box = $('customerSuggestions');
  var q = $('inputCustomer').value.trim().toLowerCase();
  box.innerHTML = '';
  if (!state.unlocked || q.length < 1) { box.hidden = true; return; }
  var matches = state.students.filter(function (s) {
    return s.name.toLowerCase().indexOf(q) !== -1;
  }).slice(0, 6);
  if (!matches.length) { box.hidden = true; return; }
  matches.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'suggestion';
    var strong = document.createElement('strong');
    strong.textContent = s.name;
    var span = document.createElement('span');
    span.textContent = [s.address || '', s.grade ? 'Klasse ' + s.grade : ''].filter(Boolean).join(' · ');
    b.appendChild(strong);
    b.appendChild(span);
    b.addEventListener('click', function () { selectStudent(s); });
    box.appendChild(b);
  });
  box.hidden = false;
}
function hideSuggestions() { $('customerSuggestions').hidden = true; }
function matchStudentByName(name) {
  if (!state.unlocked) return null;
  var q = String(name || '').trim().toLowerCase();
  if (!q) return null;
  return state.students.find(function (s) { return s.name.toLowerCase() === q; }) || null;
}

/* ---------------- Stunde buchen / Fahrt speichern ---------------- */
function homePlaceAddress() {
  var home = state.places.find(function (p) { return p.id === 'place-home'; });
  return home ? home.address : HOME_ADDRESS;
}
function buildTourObject(c) {
  var customer = $('inputCustomer').value.trim();
  var date = $('inputDate').value || todayISO();
  return {
    id: uid('tour'),
    customer: customer,
    name: $('inputTourName').value.trim(),
    date: date,
    monthKey: monthKeyOf(date),
    distanceRaw: c.oneWay,
    isRoundTrip: $('roundTripToggle').checked,
    effectiveDistance: c.effective,
    costPerKm: c.rate,
    consumption: c.consumption,
    fuelPrice: c.fuelPrice,
    fuelLiters: c.liters,
    kmCharge: c.kmCharge,
    tieredPricingEnabled: c.tiersEnabled,
    appliedTier: c.appliedTier,
    flatSurcharge: c.flatSurcharge,
    fuelCost: c.fuelCost,
    totalCost: c.travelTotal,
    cur: state.settings.currency,
    profileName: activeProfile().name,
    createdAt: new Date().toISOString(),
    sessionId: '',
    crmTripId: '',
    studentId: state.selectedStudent ? state.selectedStudent.id : '',
    studentName: state.selectedStudent ? state.selectedStudent.name : customer,
    sessionFee: c.lessonFee,
    lessonTotal: c.grandTotal,
    sessTime: $('inputTime').value || '',
    sessDuration: c.duration,
    sessSubject: $('inputSubject').value.trim(),
    sessTopics: $('inputTopics').value.trim(),
    sessLocation: $('inputLocation').value,
    origin: $('inputStart').value.trim() || homePlaceAddress(),
    destination: $('inputDest').value.trim()
  };
}
function saveTourLocal(tour) {
  state.tours.push(tour);
  saveJSON(LS.tours, state.tours);
}
function bookLesson() {
  if (!state.unlocked) { toast(t('needPin'), true); openPinModal(); return; }
  if (!state.selectedStudent) { toast(t('needStudent'), true); return; }
  var c = compute();
  if (c.oneWay <= 0) { toast(t('needDistance'), true); return; }
  var s = state.selectedStudent;
  var tour = buildTourObject(c);
  var btn = $('btnBook');
  btn.disabled = true;
  var sessionParams = {
    action: 'saveSession',
    studentId: s.id, studentName: s.name,
    date: tour.date, time: tour.sessTime, durationMinutes: tour.sessDuration,
    subject: tour.sessSubject, topics: tour.sessTopics, locationType: tour.sessLocation,
    address: s.address || '', travelDistanceKm: c.effective, travelCost: c.travelTotal,
    sessionFee: c.lessonFee, status: 'planned', notes: ''
  };
  apiPost(sessionParams).then(function (data) {
    if (!data || !data.ok || !data.session) throw new Error('session');
    tour.sessionId = data.session.id;
    return apiPost({
      action: 'saveTrip', sessionId: tour.sessionId, studentId: s.id, studentName: s.name,
      date: tour.date, purpose: tour.name || ('Mathe-Nachhilfe ' + s.name),
      origin: tour.origin, destination: tour.destination || s.address || '',
      distanceKm: c.effective, isRoundTrip: tour.isRoundTrip, ratePerKm: c.rate,
      kmCharge: c.kmCharge, flatSurcharge: c.flatSurcharge, fuelCost: c.fuelCost, totalCost: c.travelTotal
    });
  }).then(function (data) {
    if (data && data.ok && data.trip) tour.crmTripId = data.trip.id;
    saveTourLocal(tour);
    var saveDistance = Promise.resolve();
    if (state.distanceSource === 'live' && (!s.distanceKm || num(s.distanceKm, 0) <= 0)) {
      var updated = Object.assign({}, s, { distanceKm: c.oneWay });
      saveDistance = apiPost(Object.assign({ action: 'saveStudent' }, updated)).then(function () {
        s.distanceKm = c.oneWay;
        toast(t('studentSavedDistance'));
      }).catch(function () {});
    }
    return saveDistance.then(function () {
      btn.disabled = false;
      toast(t('bookedOk'));
      state.accMonth = tour.monthKey;
      state.accCustomer = '';
      resetCalcKeepDate();
      showView('accounting');
    });
  }).catch(function () {
    btn.disabled = false;
    toast(t('saveError'), true);
  });
}
function saveTripOnly() {
  var c = compute();
  if (c.oneWay <= 0) { toast(t('needDistance'), true); return; }
  var tour = buildTourObject(c);
  var finish = function () {
    saveTourLocal(tour);
    toast(t('savedOk'));
    state.accMonth = tour.monthKey;
    state.accCustomer = '';
    resetCalcKeepDate();
    showView('accounting');
  };
  if (state.unlocked) {
    apiPost({
      action: 'saveTrip', sessionId: '', studentId: tour.studentId, studentName: tour.studentName,
      date: tour.date, purpose: tour.name, origin: tour.origin, destination: tour.destination,
      distanceKm: c.effective, isRoundTrip: tour.isRoundTrip, ratePerKm: c.rate,
      kmCharge: c.kmCharge, flatSurcharge: c.flatSurcharge, fuelCost: c.fuelCost, totalCost: c.travelTotal
    }).then(function (data) {
      if (data && data.ok && data.trip) tour.crmTripId = data.trip.id;
      finish();
    }).catch(function () {
      toast(t('saveError'), true);
    });
  } else {
    finish();
  }
}
function resetCalcKeepDate() {
  $('inputCustomer').value = '';
  $('inputTourName').value = '';
  $('inputDistance').value = '';
  $('inputTopics').value = '';
  $('inputStart').value = '';
  $('inputDest').value = '';
  $('routeStatus').textContent = '';
  state.selectedStudent = null;
  state.distanceSource = 'manual';
  state.routeStart = null;
  state.routeDest = null;
  updateCrmBadge();
  applyProfileToCalc(activeProfile());
}
function copySummary() {
  var c = compute();
  var lines = [
    'TravelCalc — ' + fmtDate($('inputDate').value || todayISO()),
    t('customerLabel') + ': ' + ($('inputCustomer').value.trim() || '—'),
    t('tourLabel') + ': ' + ($('inputTourName').value.trim() || '—'),
    t('resDistance') + ': ' + fmtNum(c.effective) + ' km' + ($('roundTripToggle').checked ? ' (' + t('roundTripShort') + ')' : ''),
    t('resKmCharge') + ': ' + fmtMoney(c.kmCharge),
    t('resTier') + ': ' + fmtMoney(c.flatSurcharge),
    t('resFuel') + ': ' + fmtMoney(c.fuelCost) + ' (' + fmtNum(c.liters, 1) + ' L)',
    t('resTravelTotal') + ': ' + fmtMoney(c.travelTotal)
  ];
  if (state.selectedStudent) {
    lines.push(t('resLessonFee') + ': ' + fmtMoney(c.lessonFee));
    lines.push(t('resLessonTotal') + ': ' + fmtMoney(c.grandTotal));
  }
  var text = lines.join('\n');
  var done = function () { toast(t('copiedOk')); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
  } else {
    fallbackCopy(text);
    done();
  }
}
function fallbackCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}

/* ---------------- Fahrtenbuch ---------------- */
function filteredTours() {
  var list = state.tours.slice();
  if (state.accMonth) list = list.filter(function (x) { return x.monthKey === state.accMonth; });
  if (state.accCustomer) list = list.filter(function (x) { return x.customer === state.accCustomer; });
  if (state.accSearch) {
    var q = state.accSearch.toLowerCase();
    list = list.filter(function (x) {
      return (x.customer + ' ' + x.name + ' ' + (x.profileName || '')).toLowerCase().indexOf(q) !== -1;
    });
  }
  var s = state.accSort;
  list.sort(function (a, b) {
    if (s === 'newest') return (b.date + ' ' + (b.createdAt || '')).localeCompare(a.date + ' ' + (a.createdAt || ''));
    if (s === 'oldest') return (a.date + ' ' + (a.createdAt || '')).localeCompare(b.date + ' ' + (b.createdAt || ''));
    if (s === 'highest') return b.totalCost - a.totalCost;
    if (s === 'lowest') return a.totalCost - b.totalCost;
    if (s === 'customer') return String(a.customer).localeCompare(String(b.customer));
    return 0;
  });
  return list;
}
function renderAccounting() {
  renderMonthBar();
  renderKpis();
  renderCustomerChips();
  renderTourList();
}
function renderMonthBar() {
  var bar = $('monthBar');
  bar.innerHTML = '';
  var months = {};
  state.tours.forEach(function (x) { months[x.monthKey] = (months[x.monthKey] || 0) + 1; });
  var keys = Object.keys(months).sort().reverse();
  if (state.accMonth && !months[state.accMonth]) state.accMonth = keys[0] || '';
  var all = document.createElement('button');
  all.type = 'button';
  all.className = 'month-pill' + (state.accMonth === '' ? ' active' : '');
  all.textContent = t('allTours') + ' (' + state.tours.length + ')';
  all.addEventListener('click', function () { state.accMonth = ''; state.accCustomer = ''; renderAccounting(); });
  bar.appendChild(all);
  keys.forEach(function (ym) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'month-pill' + (state.accMonth === ym ? ' active' : '');
    b.textContent = monthLabel(ym) + ' (' + months[ym] + ')';
    b.addEventListener('click', function () { state.accMonth = ym; state.accCustomer = ''; renderAccounting(); });
    bar.appendChild(b);
  });
}
function renderKpis() {
  var list = filteredTours();
  var km = 0, total = 0, flat = 0, fuel = 0, liters = 0;
  list.forEach(function (x) {
    km += num(x.effectiveDistance, 0);
    total += num(x.totalCost, 0);
    flat += num(x.kmCharge, 0) + num(x.flatSurcharge, 0);
    fuel += num(x.fuelCost, 0);
    liters += num(x.fuelLiters, 0);
  });
  var cards = [
    [t('kpiDistance'), fmtNum(km) + ' km', list.length + ' ' + t('kpiTrips')],
    [t('kpiTotal'), fmtMoney(total), list.length ? 'Ø ' + fmtMoney(total / list.length) : '—'],
    [t('kpiFlat'), fmtMoney(flat), ''],
    [t('kpiFuel'), fmtMoney(fuel), fmtNum(liters, 1) + ' L']
  ];
  var grid = $('kpiGrid');
  grid.innerHTML = '';
  cards.forEach(function (c) {
    var div = document.createElement('div');
    div.className = 'kpi';
    var l = document.createElement('div'); l.className = 'kpi-label'; l.textContent = c[0];
    var v = document.createElement('div'); v.className = 'kpi-value'; v.textContent = c[1];
    var s = document.createElement('div'); s.className = 'kpi-sub'; s.textContent = c[2];
    div.appendChild(l); div.appendChild(v); div.appendChild(s);
    grid.appendChild(div);
  });
}
function renderCustomerChips() {
  var box = $('customerChips');
  box.innerHTML = '';
  var base = state.tours.slice();
  if (state.accMonth) base = base.filter(function (x) { return x.monthKey === state.accMonth; });
  var agg = {};
  base.forEach(function (x) {
    if (!agg[x.customer]) agg[x.customer] = { n: 0, km: 0, total: 0 };
    agg[x.customer].n += 1;
    agg[x.customer].km += num(x.effectiveDistance, 0);
    agg[x.customer].total += num(x.totalCost, 0);
  });
  var names = Object.keys(agg).sort(function (a, b) { return agg[b].total - agg[a].total; });
  names.forEach(function (name) {
    var a = agg[name];
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (state.accCustomer === name ? ' active' : '');
    var strong = document.createElement('strong');
    strong.textContent = name;
    var small = document.createElement('small');
    small.textContent = a.n + ' × · ' + fmtNum(a.km) + ' km · ' + fmtMoney(a.total);
    b.appendChild(strong);
    b.appendChild(small);
    b.addEventListener('click', function () {
      state.accCustomer = state.accCustomer === name ? '' : name;
      renderAccounting();
    });
    box.appendChild(b);
  });
}
function renderTourList() {
  var list = filteredTours();
  var box = $('tourList');
  box.innerHTML = '';
  $('noTours').hidden = list.length !== 0;
  list.forEach(function (tour) {
    var card = document.createElement('div');
    card.className = 'tour-card';
    var head = document.createElement('div');
    head.className = 'tour-head';
    var name = document.createElement('span');
    name.className = 'tour-name';
    name.textContent = tour.customer + (tour.name ? ' — ' + tour.name : '');
    var amount = document.createElement('span');
    amount.className = 'tour-amount';
    amount.textContent = fmtMoney(tour.totalCost);
    head.appendChild(name);
    head.appendChild(amount);
    card.appendChild(head);
    var sub = document.createElement('div');
    sub.className = 'tour-sub';
    var parts = [fmtDate(tour.date), fmtNum(tour.effectiveDistance) + ' km' + (tour.isRoundTrip ? ' (' + t('roundTripShort') + ')' : '')];
    if (tour.profileName) parts.push(tour.profileName);
    if (num(tour.flatSurcharge, 0) > 0) parts.push(t('tierBadge') + ': ' + fmtMoney(tour.flatSurcharge));
    if (tour.sessionId) parts.push(t('lessonLine') + ': ' + fmtMoney(tour.lessonTotal));
    sub.textContent = parts.join(' · ');
    card.appendChild(sub);
    var actions = document.createElement('div');
    actions.className = 'tour-actions';
    [['tourPrint', function () { printTour(tour); }],
     ['tourLoad', function () { loadTourIntoCalc(tour); }],
     ['tourEdit', function () { openEditTour(tour); }],
     ['tourDelete', function () { deleteTour(tour); }]].forEach(function (pair) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini-btn';
      b.textContent = t(pair[0]);
      b.addEventListener('click', pair[1]);
      actions.appendChild(b);
    });
    card.appendChild(actions);
    box.appendChild(card);
  });
}
function loadTourIntoCalc(tour) {
  $('inputCustomer').value = tour.customer || '';
  $('inputTourName').value = tour.name || '';
  $('inputDate').value = tour.date || todayISO();
  $('inputDistance').value = tour.distanceRaw;
  $('roundTripToggle').checked = !!tour.isRoundTrip;
  if (tour.costPerKm) $('inputRate').value = tour.costPerKm;
  if (tour.consumption) $('inputConsumption').value = tour.consumption;
  if (tour.fuelPrice) $('inputFuelPrice').value = tour.fuelPrice;
  if (tour.sessionId && tour.studentId) {
    var s = state.students.find(function (x) { return String(x.id) === String(tour.studentId); });
    if (s) state.selectedStudent = s;
    else if (tour.studentName) $('inputCustomer').value = tour.studentName;
  } else {
    state.selectedStudent = null;
  }
  state.distanceSource = 'manual';
  updateCrmBadge();
  renderCalc();
  showView('calculator');
}
function openEditTour(tour) {
  $('etId').value = tour.id;
  $('etCustomer').value = tour.customer || '';
  $('etName').value = tour.name || '';
  $('etDate').value = tour.date || todayISO();
  $('etDistance').value = tour.distanceRaw;
  $('etRoundTrip').checked = !!tour.isRoundTrip;
  $('editTourModal').hidden = false;
}
function saveEditedTour() {
  var id = $('etId').value;
  var tour = state.tours.find(function (x) { return x.id === id; });
  if (!tour) return;
  var prof = profileByName(tour.profileName);
  var oneWay = num($('etDistance').value, 0);
  var roundTrip = $('etRoundTrip').checked;
  var effective = round2(roundTrip ? oneWay * 2 : oneWay);
  var kmCharge = round2(effective * num(tour.costPerKm, 0));
  var appliedTier = null;
  var flat = 0;
  if (tour.tieredPricingEnabled) {
    (prof.tiers || []).forEach(function (tier) {
      if (effective >= tier.minKm && (!appliedTier || tier.minKm > appliedTier.minKm)) appliedTier = tier;
    });
    flat = appliedTier ? appliedTier.amount : 0;
  }
  var liters = round2(effective / 100 * num(tour.consumption, 0));
  var fuelCost = round2(liters * num(tour.fuelPrice, 0));
  var travelTotal = round2(kmCharge + flat + fuelCost);
  tour.customer = $('etCustomer').value.trim();
  tour.name = $('etName').value.trim();
  tour.date = $('etDate').value || tour.date;
  tour.monthKey = monthKeyOf(tour.date);
  tour.distanceRaw = oneWay;
  tour.isRoundTrip = roundTrip;
  tour.effectiveDistance = effective;
  tour.kmCharge = kmCharge;
  tour.appliedTier = appliedTier;
  tour.flatSurcharge = round2(flat);
  tour.fuelLiters = liters;
  tour.fuelCost = fuelCost;
  tour.totalCost = travelTotal;
  tour.lessonTotal = round2(travelTotal + num(tour.sessionFee, 0));
  saveJSON(LS.tours, state.tours);
  var updates = [];
  if (tour.crmTripId) {
    updates.push(apiPost({
      action: 'saveTrip', id: tour.crmTripId, sessionId: tour.sessionId || '',
      studentId: tour.studentId || '', studentName: tour.studentName || tour.customer,
      date: tour.date, purpose: tour.name, origin: tour.origin || '', destination: tour.destination || '',
      distanceKm: effective, isRoundTrip: roundTrip, ratePerKm: num(tour.costPerKm, 0),
      kmCharge: kmCharge, flatSurcharge: round2(flat), fuelCost: fuelCost, totalCost: travelTotal
    }).catch(function () {}));
  }
  if (tour.sessionId) {
    updates.push(apiPost({
      action: 'saveSession', id: tour.sessionId, studentId: tour.studentId || '',
      studentName: tour.studentName || tour.customer, date: tour.date, time: tour.sessTime || '',
      durationMinutes: tour.sessDuration || 90, subject: tour.sessSubject || 'Mathe',
      topics: tour.sessTopics || '', locationType: tour.sessLocation || 'home',
      address: tour.destination || '', travelDistanceKm: effective, travelCost: travelTotal,
      sessionFee: num(tour.sessionFee, 0), status: 'planned', notes: ''
    }).catch(function () {}));
  }
  Promise.all(updates).then(function () {
    $('editTourModal').hidden = true;
    renderAccounting();
    toast(t('savedOk'));
  });
}
function deleteTour(tour) {
  if (!window.confirm(t('deleteConfirm'))) return;
  state.tours = state.tours.filter(function (x) { return x.id !== tour.id; });
  saveJSON(LS.tours, state.tours);
  if (tour.crmTripId) {
    apiPost({ action: 'deleteTrip', id: tour.crmTripId }).catch(function () {});
  }
  renderAccounting();
}

/* ---------------- Druck & CSV ---------------- */
function printHTML(html) {
  $('printArea').innerHTML = html;
  window.print();
}
function printTour(tour) {
  var rows = [
    [t('dateLabel'), fmtDate(tour.date)],
    [t('customerLabel'), tour.customer],
    [t('tourLabel'), tour.name || '—'],
    [t('resDistance'), fmtNum(tour.effectiveDistance) + ' km' + (tour.isRoundTrip ? ' (' + t('roundTripShort') + ')' : '')],
    [t('resKmCharge'), fmtMoney(tour.kmCharge)],
    [t('resTier'), fmtMoney(tour.flatSurcharge)],
    [t('resFuel'), fmtMoney(tour.fuelCost) + ' (' + fmtNum(tour.fuelLiters, 1) + ' L)'],
    [t('resTravelTotal'), fmtMoney(tour.totalCost)]
  ];
  if (tour.sessionId) {
    rows.push([t('resLessonFee'), fmtMoney(tour.sessionFee)]);
    rows.push([t('resLessonTotal'), fmtMoney(tour.lessonTotal)]);
  }
  var html = '<h1>' + esc(t('receiptTitle')) + '</h1><p class="print-meta">TravelCalc · ' + esc(t('reportCreated')) + ' ' + fmtDate(todayISO()) + '</p><table>';
  rows.forEach(function (r) { html += '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; });
  html += '</table><div class="signatures"><div class="signature">' + esc(t('reportDriver')) + '</div><div class="signature">' + esc(t('reportAccounting')) + '</div></div>';
  printHTML(html);
}
function printReport() {
  var list = filteredTours();
  if (!list.length) { toast(t('noTours'), true); return; }
  var period = state.accMonth ? monthLabel(state.accMonth) : t('allTours');
  if (state.accCustomer) period += ' · ' + state.accCustomer;
  var total = 0, km = 0, kmCharge = 0, flat = 0, fuel = 0;
  var html = '<h1>' + esc(t('reportTitle')) + '</h1>' +
    '<p class="print-meta">' + esc(t('reportPeriod')) + ': ' + esc(period) + ' · ' + esc(t('reportCreated')) + ' ' + fmtDate(todayISO()) + '</p>' +
    '<table><thead><tr><th>Nr.</th><th>' + esc(t('dateLabel')) + '</th><th>' + esc(t('customerLabel')) + '</th><th>' + esc(t('tourLabel')) + '</th><th>' + esc(t('resDistance')) + '</th><th>' + esc(t('resKmCharge')) + '</th><th>' + esc(t('resTier')) + '</th><th>' + esc(t('resFuel')) + '</th><th>' + esc(t('resTravelTotal')) + '</th></tr></thead><tbody>';
  list.forEach(function (x, i) {
    total += num(x.totalCost, 0); km += num(x.effectiveDistance, 0);
    kmCharge += num(x.kmCharge, 0); flat += num(x.flatSurcharge, 0); fuel += num(x.fuelCost, 0);
    html += '<tr><td>' + (i + 1) + '</td><td>' + esc(fmtDate(x.date)) + '</td><td>' + esc(x.customer) + '</td><td>' + esc(x.name || '') + '</td><td>' + esc(fmtNum(x.effectiveDistance) + ' km') + '</td><td>' + esc(fmtMoney(x.kmCharge)) + '</td><td>' + esc(fmtMoney(x.flatSurcharge)) + '</td><td>' + esc(fmtMoney(x.fuelCost)) + '</td><td>' + esc(fmtMoney(x.totalCost)) + '</td></tr>';
  });
  html += '</tbody><tfoot><tr class="print-sum"><td colspan="4">' + esc(t('resTravelTotal')) + '</td><td>' + esc(fmtNum(km) + ' km') + '</td><td>' + esc(fmtMoney(kmCharge)) + '</td><td>' + esc(fmtMoney(flat)) + '</td><td>' + esc(fmtMoney(fuel)) + '</td><td>' + esc(fmtMoney(total)) + '</td></tr></tfoot></table>';
  html += '<div class="signatures"><div class="signature">' + esc(t('reportDriver')) + '</div><div class="signature">' + esc(t('reportAccounting')) + '</div></div>';
  printHTML(html);
}
function exportCsv() {
  var list = filteredTours();
  if (!list.length) { toast(t('noTours'), true); return; }
  var header = ['Datum', 'Kunde', 'Tourbezeichnung', 'Fahrzeug', 'Strecke_km', 'Hin_Rueckfahrt', 'Km_Satz_EUR', 'Staffelpauschale_EUR', 'Spritkosten_EUR', 'Gesamtbetrag_EUR'];
  var lines = [header.join(';')];
  list.forEach(function (x) {
    var row = [
      x.date, x.customer, x.name || '', x.profileName || '',
      String(x.effectiveDistance).replace('.', ','),
      x.isRoundTrip ? 'Ja' : 'Nein',
      String(x.costPerKm).replace('.', ','),
      String(x.flatSurcharge).replace('.', ','),
      String(x.fuelCost).replace('.', ','),
      String(x.totalCost).replace('.', ',')
    ];
    lines.push(row.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';'));
  });
  var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'fahrtenbuch_' + (state.accMonth || 'export') + '.csv';
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------------- Orte & Routen ---------------- */
function renderPlacesRoutes() {
  var pl = $('placeList');
  pl.innerHTML = '';
  state.places.forEach(function (p) {
    var div = document.createElement('div');
    div.className = 'list-item';
    var left = document.createElement('div');
    var n = document.createElement('div'); n.className = 'list-item-name'; n.textContent = p.name;
    var s = document.createElement('div'); s.className = 'list-item-sub'; s.textContent = p.address;
    left.appendChild(n); left.appendChild(s);
    var acts = document.createElement('div');
    acts.className = 'list-item-actions';
    [[t('setAsStart'), function () { $('inputStart').value = p.address; showView('calculator'); $('routeFinder').hidden = false; }],
     [t('setAsDest'), function () { $('inputDest').value = p.address; showView('calculator'); $('routeFinder').hidden = false; }],
     [t('placeEdit'), function () { openPlaceModal(p); }],
     [t('placeDelete'), function () { state.places = state.places.filter(function (x) { return x.id !== p.id; }); saveJSON(LS.places, state.places); renderPlacesRoutes(); renderPlaceSelects(); }]].forEach(function (pair) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mini-btn'; b.textContent = pair[0];
      b.addEventListener('click', pair[1]);
      acts.appendChild(b);
    });
    div.appendChild(left); div.appendChild(acts);
    pl.appendChild(div);
  });
  var rl = $('routeList');
  rl.innerHTML = '';
  state.routes.forEach(function (r) {
    var div = document.createElement('div');
    div.className = 'list-item';
    var left = document.createElement('div');
    var n = document.createElement('div'); n.className = 'list-item-name'; n.textContent = r.name;
    var s = document.createElement('div'); s.className = 'list-item-sub';
    s.textContent = (r.customer || '') + ' · ' + fmtNum(r.distance) + ' km' + (r.isRoundTrip ? ' (' + t('roundTripShort') + ')' : '');
    left.appendChild(n); left.appendChild(s);
    var acts = document.createElement('div');
    acts.className = 'list-item-actions';
    [[t('routeLoad'), function () { loadRouteIntoCalc(r); showView('calculator'); }],
     [t('routeEdit'), function () { openRouteModal(r); }],
     [t('routeDelete'), function () { state.routes = state.routes.filter(function (x) { return x.id !== r.id; }); saveJSON(LS.routes, state.routes); renderPlacesRoutes(); renderPreset(); }]].forEach(function (pair) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mini-btn'; b.textContent = pair[0];
      b.addEventListener('click', pair[1]);
      acts.appendChild(b);
    });
    div.appendChild(left); div.appendChild(acts);
    rl.appendChild(div);
  });
}
function openPlaceModal(p) {
  $('plId').value = p ? p.id : '';
  $('plName').value = p ? p.name : '';
  $('plAddress').value = p ? p.address : '';
  $('placeModalTitle').textContent = p ? t('placeEdit') : t('placeAdd');
  $('placeModal').hidden = false;
}
function openRouteModal(r) {
  $('rtId').value = r ? r.id : '';
  $('rtName').value = r ? r.name : '';
  $('rtCustomer').value = r ? (r.customer || '') : '';
  $('rtDistance').value = r ? r.distance : '';
  $('rtRoundTrip').checked = r ? !!r.isRoundTrip : true;
  $('routeModalTitle').textContent = r ? t('routeEdit') : t('routeAdd');
  $('routeModal').hidden = false;
}

/* ---------------- Fahrzeuge ---------------- */
function renderProfiles() {
  var box = $('profileList');
  box.innerHTML = '';
  state.profiles.forEach(function (p) {
    var card = document.createElement('div');
    card.className = 'tour-card';
    var head = document.createElement('div');
    head.className = 'tour-head';
    var name = document.createElement('span');
    name.className = 'tour-name';
    name.textContent = p.name + (p.id === state.activeProfileId ? ' · ' + t('profileActive') : '');
    var rate = document.createElement('span');
    rate.className = 'tour-amount';
    rate.textContent = fmtMoney(p.costPerKm) + '/km';
    head.appendChild(name); head.appendChild(rate);
    card.appendChild(head);
    var sub = document.createElement('div');
    sub.className = 'tour-sub';
    sub.textContent = [p.vehicle || '', fmtNum(p.consumption) + ' L/100 km', p.fuelType === 'diesel' ? 'Diesel' : (p.fuelType === 'e5' ? 'Super E5' : 'Super E10')].filter(Boolean).join(' · ');
    card.appendChild(sub);
    var actions = document.createElement('div');
    actions.className = 'tour-actions';
    [[t('profileSelect'), function () { state.activeProfileId = p.id; saveJSON(LS.profiles, state.profiles); try { localStorage.setItem(LS.activeProfile, p.id); } catch (e) {} applyProfileToCalc(p); renderProfiles(); }],
     [t('profileEdit'), function () { openProfileModal(p); }],
     [t('profileDelete'), function () {
       if (state.profiles.length <= 1) { toast(t('deleteLastProfile'), true); return; }
       state.profiles = state.profiles.filter(function (x) { return x.id !== p.id; });
       if (state.activeProfileId === p.id) state.activeProfileId = state.profiles[0].id;
       saveAll(); applyProfileToCalc(activeProfile()); renderProfiles();
     }]].forEach(function (pair) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mini-btn'; b.textContent = pair[0];
      b.addEventListener('click', pair[1]);
      actions.appendChild(b);
    });
    card.appendChild(actions);
    box.appendChild(card);
  });
}
function renderProfileTiers(tiers) {
  var list = $('pfTiersList');
  list.innerHTML = '';
  tiers.forEach(function (tier) {
    var row = document.createElement('div');
    row.className = 'tier-row';
    var minInput = document.createElement('input');
    minInput.type = 'number'; minInput.min = '0'; minInput.step = '1'; minInput.inputMode = 'decimal';
    minInput.className = 'input tier-min'; minInput.value = tier.minKm;
    var x = document.createElement('span'); x.className = 'tier-x'; x.textContent = 'km →';
    var amtInput = document.createElement('input');
    amtInput.type = 'number'; amtInput.min = '0'; amtInput.step = '0.5'; amtInput.inputMode = 'decimal';
    amtInput.className = 'input tier-amount'; amtInput.value = tier.amount;
    var eur = document.createElement('span'); eur.className = 'tier-x'; eur.textContent = state.settings.currency;
    var del = document.createElement('button');
    del.type = 'button'; del.className = 'tier-del'; del.textContent = '×';
    del.addEventListener('click', function () {
      var rows = document.querySelectorAll('#pfTiersList .tier-row');
      if (rows.length <= 1) return;
      row.remove();
    });
    row.appendChild(minInput); row.appendChild(x); row.appendChild(amtInput); row.appendChild(eur); row.appendChild(del);
    list.appendChild(row);
  });
}
function profileModalTiers() {
  var out = [];
  document.querySelectorAll('#pfTiersList .tier-row').forEach(function (row) {
    out.push({ minKm: num(row.querySelector('.tier-min').value, 0), amount: num(row.querySelector('.tier-amount').value, 0) });
  });
  out.sort(function (a, b) { return a.minKm - b.minKm; });
  return out;
}
function openProfileModal(p) {
  $('pfId').value = p ? p.id : '';
  $('pfName').value = p ? p.name : '';
  $('pfVehicle').value = p ? (p.vehicle || '') : '';
  $('pfConsumption').value = p ? p.consumption : 6.2;
  $('pfRate').value = p ? p.costPerKm : 0.30;
  $('pfFuel').value = p ? p.fuelType : state.settings.defaultFuelType;
  $('pfTierToggle').checked = p ? p.tieredPricingEnabled !== false : true;
  renderProfileTiers(p ? (p.tiers && p.tiers.length ? p.tiers : DEFAULT_TIERS.slice()) : DEFAULT_TIERS.slice());
  $('profileModalTitle').textContent = p ? t('profileEdit') : t('profileAdd');
  $('profileModal').hidden = false;
}

/* ---------------- Optionen / Backup / Reset ---------------- */
function exportBackup() {
  var data = {
    version: 3, exportedAt: new Date().toISOString(),
    profiles: state.profiles, tours: state.tours, places: state.places,
    savedRoutes: state.routes, settings: state.settings
  };
  var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'travelcalc_backup_' + todayISO() + '.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast(t('backupOk'));
}
function importBackup(file) {
  var reader = new FileReader();
  reader.onload = function () {
    try {
      var data = JSON.parse(reader.result);
      if (!data || typeof data !== 'object') throw new Error('bad');
      if (Array.isArray(data.profiles) && data.profiles.length) state.profiles = data.profiles;
      if (Array.isArray(data.tours)) state.tours = data.tours;
      if (Array.isArray(data.places) && data.places.length) state.places = data.places;
      if (Array.isArray(data.savedRoutes)) state.routes = data.savedRoutes;
      if (data.settings && typeof data.settings === 'object') {
        state.settings = Object.assign({ currency: '€', defaultFuelType: 'e10' }, data.settings);
        delete state.settings.googleMapsApiKey;
        delete state.settings.tankerkoenigApiKey;
      }
      if (!state.profiles.some(function (p) { return p.id === state.activeProfileId; })) state.activeProfileId = state.profiles[0].id;
      saveAll();
      applyProfileToCalc(activeProfile());
      renderPreset(); renderPlaceSelects(); renderPlacesRoutes(); renderProfiles(); renderAccounting();
      $('selCurrency').value = state.settings.currency;
      $('selFuelType').value = state.settings.defaultFuelType;
      toast(t('importOk'));
    } catch (e) {
      toast(t('importError'), true);
    }
  };
  reader.readAsText(file);
}
function resetAllData() {
  if (!window.confirm(t('resetConfirm'))) return;
  var toDelete = [];
  for (var i = 0; i < localStorage.length; i++) {
    var k = localStorage.key(i);
    if (k && k.indexOf('travelcalc_') === 0) toDelete.push(k);
  }
  toDelete.forEach(function (k) { localStorage.removeItem(k); });
  try { sessionStorage.removeItem(PIN_SESSION_KEY); } catch (e) {}
  state.unlocked = false;
  state.students = [];
  state.selectedStudent = null;
  state.accMonth = '';
  state.accCustomer = '';
  loadAll();
  saveAll();
  $('pinBtn').classList.remove('unlocked');
  $('pinBtn').textContent = 'PIN';
  $('selCurrency').value = state.settings.currency;
  $('selFuelType').value = state.settings.defaultFuelType;
  resetCalc();
  renderPreset(); renderPlaceSelects(); renderPlacesRoutes(); renderProfiles(); renderAccounting();
  toast(t('resetDone'));
}

/* ---------------- Start / Events ---------------- */
function renderAll() {
  renderPreset();
  renderPlaceSelects();
  renderPlacesRoutes();
  renderProfiles();
  renderAccounting();
  renderCalc();
  renderCrmPills();
  updateCrmBadge();
  $('appInfoText').textContent = 'TravelCalc v' + VERSION + ' · ' + t('appInfo');
}
function handleUrlParams() {
  var params = new URLSearchParams(window.location.search);
  var studentId = params.get('studentId');
  var name = params.get('name');
  var dest = params.get('dest');
  var dist = params.get('dist');
  if (name) $('inputCustomer').value = name;
  if (dest) $('inputDest').value = dest;
  if (dist && num(dist, 0) > 0) {
    $('inputDistance').value = num(dist, 0);
    state.distanceSource = 'manual';
  }
  if (name) $('inputTourName').value = 'Mathe-Nachhilfe ' + name;
  if (studentId) {
    if (state.unlocked) {
      var s = state.students.find(function (x) { return String(x.id) === String(studentId); });
      if (s) selectStudent(s);
    } else {
      state.pendingStudentId = studentId;
    }
  }
  if (name || dest || dist || studentId) showView('calculator');
  renderCalc();
}
function bindEvents() {
  $('logoBtn').addEventListener('click', function () { showView('home'); });
  $('homeBtnBook').addEventListener('click', function () { showView('calculator'); });
  $('homeBtnLog').addEventListener('click', function () { showView('accounting'); });
  $('profileBadge').addEventListener('click', function () { showView('profiles'); });
  document.querySelectorAll('.bottom-nav-item').forEach(function (b) {
    b.addEventListener('click', function () { showView(b.getAttribute('data-view')); });
  });
  $('langDe').addEventListener('click', function () { setLanguage('de'); });
  $('langEn').addEventListener('click', function () { setLanguage('en'); });
  if (window.location.hostname.indexOf('github.io') !== -1) {
    $('crmLink').href = '/mathecoach/admin.html';
  }
  $('pinBtn').addEventListener('click', openPinModal);
  $('pinCancel').addEventListener('click', closePinModal);
  $('pinModal').addEventListener('click', function (e) { if (e.target === $('pinModal')) closePinModal(); });
  $('pinLogout').addEventListener('click', function () { lockStudents(); closePinModal(); });
  $('pinForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var pin = $('pinInput').value.trim();
    if (!pin) return;
    unlockWithPin(pin).then(function (ok) {
      if (ok) {
        $('pinError').hidden = true;
        closePinModal();
        renderCalc();
      } else {
        $('pinError').hidden = false;
      }
    });
  });
  // Rechner
  ['inputCustomer', 'inputDate', 'inputTime', 'inputTourName', 'inputDuration', 'inputSubject', 'inputTopics', 'inputLocation', 'inputDistance', 'inputRate', 'inputConsumption', 'inputFuelPrice'].forEach(function (id) {
    $(id).addEventListener('input', renderCalc);
    $(id).addEventListener('change', renderCalc);
  });
  $('roundTripToggle').addEventListener('change', renderCalc);
  $('tierToggle').addEventListener('change', function () {
    var prof = activeProfile();
    prof.tieredPricingEnabled = $('tierToggle').checked;
    saveJSON(LS.profiles, state.profiles);
    renderCalc();
  });
  $('inputDistance').addEventListener('input', function () { state.distanceSource = 'manual'; });
  $('inputCustomer').addEventListener('input', function () {
    var match = matchStudentByName($('inputCustomer').value);
    if (match && (!state.selectedStudent || state.selectedStudent.id !== match.id)) selectStudent(match);
    else { renderSuggestions(); if (!match) { state.selectedStudent = null; updateCrmBadge(); } }
    renderCalc();
  });
  $('inputCustomer').addEventListener('focus', renderSuggestions);
  document.addEventListener('click', function (e) {
    if (!$('customerSuggestions').contains(e.target) && e.target !== $('inputCustomer')) hideSuggestions();
  });
  $('calcPreset').addEventListener('change', function () {
    var r = state.routes.find(function (x) { return x.id === $('calcPreset').value; });
    if (r) loadRouteIntoCalc(r);
  });
  $('calcPresetAdd').addEventListener('click', function () { showView('routes'); });
  $('routeFinderToggle').addEventListener('click', function () {
    $('routeFinder').hidden = !$('routeFinder').hidden;
  });
  $('fuelToggle').addEventListener('click', function () {
    $('fuelBody').hidden = !$('fuelBody').hidden;
  });
  $('gpsBtn').addEventListener('click', gpsStart);
  $('calcRouteBtn').addEventListener('click', calcRoute);
  $('startPlaceSelect').addEventListener('change', function () { if (this.value) $('inputStart').value = this.value; });
  $('destPlaceSelect').addEventListener('change', function () { if (this.value) $('inputDest').value = this.value; });
  $('tierAdd').addEventListener('click', function () {
    var tiers = currentTiers();
    var last = tiers[tiers.length - 1] || { minKm: 0, amount: 0 };
    tiers.push({ minKm: last.minKm + 20, amount: last.amount + 10 });
    renderTiers(tiers);
    onTierChange();
  });
  $('btnBook').addEventListener('click', bookLesson);
  $('btnSaveTour').addEventListener('click', saveTripOnly);
  $('btnCopy').addEventListener('click', copySummary);
  $('btnReset').addEventListener('click', resetCalc);
  // Fahrtenbuch
  $('searchInput').addEventListener('input', function () { state.accSearch = $('searchInput').value.trim(); renderAccounting(); });
  $('sortSelect').addEventListener('change', function () { state.accSort = $('sortSelect').value; renderAccounting(); });
  $('btnCsv').addEventListener('click', exportCsv);
  $('btnPrint').addEventListener('click', printReport);
  $('editTourForm').addEventListener('submit', function (e) { e.preventDefault(); saveEditedTour(); });
  $('editTourCancel').addEventListener('click', function () { $('editTourModal').hidden = true; });
  $('editTourModal').addEventListener('click', function (e) { if (e.target === $('editTourModal')) $('editTourModal').hidden = true; });
  // Orte & Routen
  $('btnAddPlace').addEventListener('click', function () { openPlaceModal(null); });
  $('placeForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('plId').value;
    var name = $('plName').value.trim();
    var address = $('plAddress').value.trim();
    if (!name || !address) return;
    if (id) {
      var p = state.places.find(function (x) { return x.id === id; });
      if (p) { p.name = name; p.address = address; }
    } else {
      state.places.push({ id: uid('place'), name: name, address: address });
    }
    saveJSON(LS.places, state.places);
    $('placeModal').hidden = true;
    renderPlacesRoutes(); renderPlaceSelects();
  });
  $('placeCancel').addEventListener('click', function () { $('placeModal').hidden = true; });
  $('btnAddRoute').addEventListener('click', function () { openRouteModal(null); });
  $('routeForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('rtId').value;
    var name = $('rtName').value.trim();
    var distance = num($('rtDistance').value, 0);
    if (!name || distance <= 0) return;
    if (id) {
      var r = state.routes.find(function (x) { return x.id === id; });
      if (r) { r.name = name; r.customer = $('rtCustomer').value.trim(); r.distance = distance; r.isRoundTrip = $('rtRoundTrip').checked; }
    } else {
      state.routes.push({ id: uid('route'), name: name, customer: $('rtCustomer').value.trim(), distance: distance, isRoundTrip: $('rtRoundTrip').checked });
    }
    saveJSON(LS.routes, state.routes);
    $('routeModal').hidden = true;
    renderPlacesRoutes(); renderPreset();
  });
  $('routeCancel').addEventListener('click', function () { $('routeModal').hidden = true; });
  // Fahrzeuge
  $('btnAddProfile').addEventListener('click', function () { openProfileModal(null); });
  $('profileForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('pfId').value;
    var tiers = profileModalTiers();
    if (!tiers.length) tiers = DEFAULT_TIERS.slice();
    var data = {
      name: $('pfName').value.trim(),
      vehicle: $('pfVehicle').value.trim(),
      consumption: num($('pfConsumption').value, 0),
      costPerKm: num($('pfRate').value, 0),
      fuelType: $('pfFuel').value,
      tieredPricingEnabled: $('pfTierToggle').checked,
      tiers: tiers
    };
    if (!data.name) return;
    if (id) {
      var p = state.profiles.find(function (x) { return x.id === id; });
      if (p) Object.assign(p, data);
    } else {
      var np = Object.assign({ id: uid('prof'), isDefault: false }, data);
      state.profiles.push(np);
      state.activeProfileId = np.id;
    }
    saveAll();
    $('profileModal').hidden = true;
    applyProfileToCalc(activeProfile());
    renderProfiles();
  });
  $('profileCancel').addEventListener('click', function () { $('profileModal').hidden = true; });
  $('pfTierAdd').addEventListener('click', function () {
    var tiers = profileModalTiers();
    var last = tiers[tiers.length - 1] || { minKm: 0, amount: 0 };
    tiers.push({ minKm: last.minKm + 20, amount: last.amount + 10 });
    renderProfileTiers(tiers);
  });
  // Optionen
  $('selCurrency').addEventListener('change', function () {
    state.settings.currency = $('selCurrency').value;
    saveJSON(LS.settings, state.settings);
    renderCalc(); renderAccounting();
  });
  $('selFuelType').addEventListener('change', function () {
    state.settings.defaultFuelType = $('selFuelType').value;
    saveJSON(LS.settings, state.settings);
    if (!$('inputFuelPrice').value) $('inputFuelPrice').value = defaultFuelPrice(state.settings.defaultFuelType);
    renderCalc();
  });
  $('btnBackup').addEventListener('click', exportBackup);
  $('btnImport').addEventListener('click', function () { $('importFile').click(); });
  $('importFile').addEventListener('change', function () {
    if (this.files && this.files[0]) importBackup(this.files[0]);
    this.value = '';
  });
  $('btnResetAll').addEventListener('click', resetAllData);
  window.addEventListener('beforeprint', function () { document.title = 'TravelCalc'; });
}
function init() {
  loadAll();
  state.unlocked = isUnlocked();
  if (state.unlocked) {
    $('pinBtn').classList.add('unlocked');
    $('pinBtn').textContent = '✓ ' + t('crmActive');
  }
  $('inputDate').value = todayISO();
  $('selCurrency').value = state.settings.currency;
  $('selFuelType').value = state.settings.defaultFuelType;
  bindEvents();
  applyLanguage();
  applyProfileToCalc(activeProfile());
  if (state.unlocked) loadStudents();
  handleUrlParams();
  renderHome();
  if ('serviceWorker' in navigator && navigator.serviceWorker) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
}
document.addEventListener('DOMContentLoaded', init);
