# Schiebepuzzle Web-App

Eine lokale React-Web-App zum Erstellen, Zuschneiden, Spielen und Auswerten von Schiebepuzzles. Die App ist inzwischen mehr als ein MVP: Sie umfasst Startscreen, Bild-Upload, Zufallsbilder, Crop-Werkzeug, Canvas-Spielansicht, Hinweise, Solver, Autosave, Wiederherstellung, Statistik, Galerie, Sammlungen, Backup-Import/-Export und Musik.

## Funktionsumfang

- Eigene Bilder hochladen und als Puzzle-Motiv verwenden.
- Zufallsbilder aus mehreren Quellen laden, optional mit Suchbegriffen, darunter keylose Openverse-, LoremFlickr- und Cleveland-Museum-Suchen sowie optionale Flickr-, Unsplash- und weitere externe Provider. Ein Provider-Coordinator mischt die Quellen pro Anfrage gewichtet zufaellig und nimmt fehlschlagende Anbieter kurzzeitig aus der Auswahl.
- KI-generierte Puzzle-Motive per Prompt ueber Pollinations Z-Image Turbo erstellen.
- Bildzuschnitt mit Crop-Ansicht, Transform und Puzzle-Konfiguration.
- Schiebepuzzle mit Canvas-Rendering, Drag-/Keyboard-Interaktion und visuellen Hervorhebungen.
- Manuelle Pause per Schaltflaeche oder `P` sowie automatische Pause bei verstecktem Browser-Tab; Timer stoppt und Brett sowie Zielbild werden verdeckt.
- Loesbare Shuffle-Logik, konkrete Klartext-Hinweise mit Ist-/Sollposition und priorisierten Canvas-Markierungen, ein abschaltbarer visueller Bereichsfokus im Zielbild sowie direktes Fortschrittsfeedback nach Zuegen.
- Adaptive Geisteransicht auf dem Brett mit Vollbild-, Kontur- und Kantenmodus, Fokus- oder Falschkachel-Bereich, optionalem Pulsieren, progressiv schwaecherer Hilfe, `Shift+G`-Moduswechsel, `+`/`-`-Staerkeregelung und separatem Nutzungs-Tracking in Statistik und Rohdaten.
- Konfigurierbare Heatmap mit klassischen Entfernungs-Farbflaechen, Richtungspfeilen oder Fortschrittsvergleich der letzten fuenf Zuege, optionalen kompakten X-/Y-Zielabweichungen, Intensitaetsregler und separatem Nutzungs-Tracking in Statistik und Rohdaten. Bewegliche Kacheln erhalten zusaetzlich eine gruen/gelb/rote Zugpotenzial-Bewertung; die beste Option wird mit derselben Solver-/Verlaufslogik wie der konkrete Hinweis bestimmt und direkt am Board sowie in der Heatmap-Karte erklaert. Ein optionaler interaktiver Zielpfad nummeriert bis zu vier folgende Solver-Zuege, erklaert jeden Schritt kompakt und meldet Fortschritt, erreichtes Zwischenziel oder eine notwendige Neuberechnung nach Abweichungen. Die X-/Y-Anzeige aktiviert automatisch Farbflaechen; Pfeile oder Verlauf blenden sie wieder aus. Dabei zeigt `X+` nach rechts und `Y+` nach oben.
- Exakter Solver ueber separaten Worker fuer passende Puzzle-Groessen.
- Bei einer neuen normalen Runde startet die erste automatische Speicherung direkt nach dem Aufbau des Spielbretts. Weitere Änderungen werden gebündelt gespeichert. Nach einer Unterbrechung zeigt „Runde fortsetzen?“ das Motiv und den letzten Speicherzeitpunkt. „Später“ oder Escape verschiebt die Entscheidung bis zum nächsten Start. „Nicht mehr fragen“ beendet die Erinnerung für diesen Spielstand. Er bleibt unter „Spielstände“ verfügbar.
- In „Spielstände“ erstellt „Titel mit KI erstellen“ einen Namen für die ausgewählte Partie ohne Titel. Die Aktion über der Liste berücksichtigt fehlende Titel auf allen Seiten. Bereits benannte Partien und laufende Anfragen werden übersprungen. Schlägt die Erstellung fehl, bleibt der Spielstand mit seinem bisherigen Namen erhalten.
- Autosave, kreative KI-Titel fuer neue Spielstaende, motivbasierte Titel-Wiederverwendung, maximal 30 aktive Spielstaende mit 5er-Seitennavigation, Resume-Flow, Recovery-Dialog und Last-Session-Wiederaufnahme. Der Startscreen zeigt zusaetzlich motivweit deduplizierte Challenge-Medaillen, oeffnet die Galerie direkt mit Medaillenfiltern, weist beim Fortsetzen auf das naechste erreichbare Challenge-Ziel hin und bietet eine Schnellaktion zur gefilterten, nach Upgrade-Potenzial sortierten Medaillen-Jagd.
- Sentiment-basiertes Bild-Theme: hochgeladene, generierte oder wiederverwendete Motive praegen standardmaessig die komplette UI-Farbwelt; Stimmung und Palette werden rein lokal aus Farbe, Helligkeit, Kontrast und Waerme berechnet und zentral im Menue ein- oder ausgeschaltet.
- Statistik mit Dashboard, Diagramme & Trends, Medaillen-Aufstiegen sowie Rohdaten & Details. Recharts zeigt Laufarten und die beste Challenge-Medaille pro Motiv als Ringdiagramme. Verlauf und Verteilung haben eigene Zeiträume und Messwerte. Die Verteilung verwendet im dichtesten Bereich 15-Sekunden-Intervalle oder passende Aktionsintervalle und fasst leere Bereiche zusammen. Die Medaillenansicht zeigt fünf Motive pro Seite mit Medaillenfilter und Sortierung. Zur gewählten Serie erscheinen Rastergröße, Vorlage, bester Versuch und der Unterschied in Zeit und Nettozügen. Die Vorschau öffnet die Galerie-Details. Bei älteren Medaillen ohne Vorlage bleiben die Werte des Medaillenlaufs sichtbar. Unter „Rohdaten & Details“ zeigt die Stufen-Tabelle vier sortierbare Profile. Die Balken geben den Anteil an allen Siegen an. Die Einzellauf-Tabelle zeigt kompakt 12 Läufe pro Seite und im Vollbild 16 mit seitlichen Filtern auf großen Bildschirmen. Die Seitenzahl erlaubt direkte Sprünge. Ein Klick auf eine Zeile zeigt die Details. Filter für Stufe, Laufart, Spielhilfe, Zeitraum, Medaille, Korrekturen, Spielzeit und Züge lassen sich kombinieren. CSV exportiert die gewählte Ansicht und berücksichtigt alle Einzellauf-Filter über sämtliche Seiten. JSON enthält die gesamten Rohdaten. Beide Formate landen in `statistik-exporte/`.
- Galerie gelöster Motive mit durchsuchbarer Tag-Liste und zwölf Bildern pro Seite. Im Querformat bis 380 Pixel Höhe werden sechs Bilder angezeigt. Mehrere Tags kombinierst du als UND-Filter. Bei mehr als drei Seiten gibt es eine direkte Seitenauswahl. Die Pfeiltasten wechseln das Motiv, Bild auf und Bild ab blättern, Pos1 und Ende springen zum ersten und letzten Treffer. Die große Vorschau behält die Auswahl. Bei fehlendem Original dient die gespeicherte Vorschau als Ersatz. Der Medaillenfortschritt bleibt über „Laufdetails“ und „Sammeln“ sichtbar, auch wenn die Liste der Tags und Sammlungsvorschläge länger ist. Die drei Punkte öffnen das Menü zum Löschen des ausgewählten Motivs. Die Info neben dem Motivzähler öffnet den Galerieüberblick.
- Bildspezifische Farbpaletten für Galerie, Spielstände, Sammlungen und Details folgen dem zentralen Palettenschalter. Die Laufdetails zeigen feste Goldziele, getrennte persönliche Bestwerte für Zeit und Züge sowie die beste Medaille je Raster.
- Medaillenfilter, Jagd-Ziele, Sortierung nach Verbesserungspotenzial und Medaillen-Fortschritt pro Motiv. Das Gewinnfenster vergleicht Zeit und Netto-Züge mit der Vorlage oder Schätzung und zeigt das nächste erreichbare Medaillenziel. Ohne Ziel zeigt es den letzten Lauf und die Bestwerte der Stufe, soweit vorhanden. Der Stufenvergleich lässt sich aufklappen. Die Aktionen bleiben unten sichtbar. Die Übersicht in den Laufdetails zeigt zunächst alle Läufe des Motivs. Wähle bei mehreren Startbrettern eines aus, um die Liste und Rekorde einzugrenzen. Die aktuellen Gold- und Diamantziele gelten für das abgebildete Startbrett. Alte Medaillen bleiben erhalten. Filtere unabhängig nach Ergebnis und Regelwerk, sortiere über die Spalten und klappe einzelne Läufe auf. „Vergleich“ stellt einen Lauf einem Ziel oder einem weiteren Lauf gegenüber. Bei abweichenden oder unbekannten Startbedingungen erscheint ein Hinweis. „Medaillenverlauf“ trennt die besten Medaillen je Raster vom Verlauf der ausgewählten Serie. Das Motiv lässt sich vergrößern, einer Sammlung hinzufügen oder neu konfigurieren.
- Optionales KI-Tagging mit Wiederholung, manuelle Tags im Detaildialog oder per Mehrfachauswahl und dauerhaft abgelehnte KI-Tags. Die Tag-Verwaltung nutzt die lokale Taxonomie, eigene Kategorien, bestätigungspflichtige KI-Vorschläge und gespeicherte Kategoriezuordnungen. Tags lassen sich als UND-Filter kombinieren. Die Laufdetails zeigen ähnliche Motive und ermöglichen die Online-Bildersuche nach Tags mit direktem Zuschnitt.
- Nach der Bildauswahl öffnet „Tags“ die Bearbeitung für alle Läufe dieses Motivs. Mit „Hinzufügen“ oder der Eingabetaste werden Tags vorgemerkt, mit × entfernt und mit „Speichern“ übernommen. Unter „Galerie → Tags verwalten“ öffnet ein Klick auf den Tag die Motivvorschau. Häkchen kombinieren Tags für „Filter anwenden“. Wähle beim gewünschten Tag „Neue Kategorie für …“, gib Namen und Symbol an und bestätige mit „Anlegen und zuordnen“. Dabei wechselt nur dieser Tag die Kategorie. Die Motive behalten ihre Tags. Leere Kategorien zeigen verfügbare Tags mit Bildvorschau. Erst „Zuordnen“ verschiebt den Tag in die Kategorie. Gleichnamige Kategorien erscheinen gemeinsam.
- Tag-basierte Partikeleffekte beim Gewinn: Alle statischen Tag-Kategorien besitzen passende visuelle Effekte, spezifische Motive wie Musik, Schnee, Regen, Meer, Blumen, Cyberpunk und Fantasie erhalten eigene Varianten, und selbst erstellte Kategorien werden ueber ihr Kategorie-Icon sinnvoll zugeordnet. Suchbegriffe und vorhandene Galerie-Tags greifen sofort; fuer neue Uploads wird die semantische Effektanalyse bereits waehrend des Spiels vorbereitet.
- „Sammeln“ zeigt pro Seite bis zu fünf Sammlungen mit Vorschaubildern und die Kachel „Neue Sammlung“. Bereits enthaltene Motive sind gesperrt. Mit den Pfeiltasten zwischen Kacheln wechseln, mit der Leertaste auswählen und unten das Hinzufügen bestätigen. Das Original bleibt in der Galerie.
- Bild-Sammlungen für Lieblingsmotive aus der Galerie mit sechs Motiven je Seite, fester Aktionsleiste für das ausgewählte Motiv, visuell sowie per Tooltip getrennt gekennzeichneten KI- und direkten Tag-Sammlungsvorschlaegen, automatischem Motiv-Tag beim Annehmen eines KI-Sammlungsvorschlags, allen priorisierten direkten Vorschlaegen fuer namensgleiche Motiv-Tags, motivweit deduplizierten Sammlungen aus Tag-Treffern und denselben bearbeitbaren Motiv-Tags wie im Galerie-Detail. Wird dort ein Tag entfernt, wird das Motiv zugleich aus der namensgleichen Tag-Sammlung entfernt.
- „Backup exportieren“ öffnet „Sichern“. Mit „Backup erstellen“ sicherst du den aktuellen Stand. „Backup importieren“ öffnet „Wiederherstellen“. Wähle eine Karte, prüfe das Datum und bestätige den Import erst, wenn du den aktuellen Stand ersetzen möchtest. Auch das Löschen einer Backup-Datei erfordert eine Bestätigung.
- Über den Lautsprecher öffnest du die Wiedergabe mit Titel, Interpret, Quelle, verfügbarer Lizenz und Lautstärke. Die Musiknote öffnet die Auswahl unter 15 Stilen. Mit den Pfeiltasten wechselst du im Raster, Enter wählt den Stil und Esc schließt das Fenster.
- Für Jamendo wird `VITE_JAMENDO_CLIENT_ID` verwendet. Die Musik spielt direkt im Audioelement. Wenn ein Stream nach acht Sekunden noch nicht gestartet ist, kann die App auf lokale Musik des gewählten Stils wechseln. Sie versucht anschließend im Hintergrund, wieder eine externe Quelle zu finden.
- F1 öffnet die Hilfe mit Themenleiste oder mobiler Themenauswahl. Die Suche erfasst den gewählten Bereich und allgemeine Hinweise, einschließlich Challenge- und Medaillenregeln im jeweiligen Bereich.
- F8 öffnet die Command Palette mit getrennten Aktionen und Musikstilen. Die Suche erfasst beide Gruppen. Im Raster wählst du mit den Pfeiltasten und bestätigst mit Enter. Zu den Aktionen gehören Medaillen-Aufstiege und Medaillen-Jagd.
- Kontextmenüs mit gruppierten Befehlen. In zweispaltigen Menüs wechseln ← und → die Spalte. ↑ und ↓ wählen den nächsten oder vorherigen Befehl, Esc schließt das Menü.
- Theme-Umschaltung und Motion-Animationen.
- Konsistente animierte Wartezustaende fuer KI-, Netzwerk-, Speicher-, Import-, Export-, Solver- und Hintergrundaufgaben mit reduzierter Bewegung fuer entsprechende Systemeinstellungen.

## Technologie

- React 18 und TypeScript
- Vite 5 als Dev-Server und Build-Tool
- HTML5 Canvas fuer Puzzle-Rendering
- `motion` / `motion/react` fuer Animationen
- `@react-spring/web` fuer federnde Zahlen- und Karten-Mikrointeraktionen
- `recharts` fuer responsive Statistikdiagramme
- `lucide-react` fuer konsistente React-SVG-Icons
- Vitest, Testing Library und jsdom fuer Tests
- ESLint mit TypeScript-, React-Hooks- und React-Refresh-Regeln
- Lokale Vite-Middleware in `localApi.ts` fuer `/api/*`

## Installation

```bash
npm install
```

Optional kann eine lokale `.env` aus `.env.example` angelegt werden. Ohne diese Schluessel nutzt die App weiterhin lokale Fallbacks oder Provider, die ohne Key funktionieren.

```env
VITE_JAMENDO_CLIENT_ID=deine_jamendo_client_id
VITE_FLICKR_API_KEY=dein_flickr_api_key
VITE_UNSPLASH_ACCESS_KEY=dein_unsplash_access_key
VITE_PEXELS_API_KEY=dein_pexels_api_key
VITE_PIXABAY_API_KEY=dein_pixabay_api_key
VITE_SMITHSONIAN_API_KEY=dein_smithsonian_api_key
POLLINATIONS_API_KEY=dein_pollinations_secret_key
POLLINATIONS_IMAGE_MODEL=zimage
CLOUDFLARE_ACCOUNT_ID=deine_cloudflare_account_id
CLOUDFLARE_API_TOKEN=dein_cloudflare_workers_ai_token
CLOUDFLARE_IMAGE_MODEL=@cf/black-forest-labs/flux-1-schnell
GEMINI_API_KEY=dein_gemini_api_key
GEMINI_GALLERY_MODEL=gemini-2.5-flash
LLM_PROVIDER=gemini
LLM_FALLBACK_PROVIDER=openrouter
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_API_KEY=dein_openrouter_key
LLM_MODEL=openrouter/free
GROQ_API_KEY=dein_groq_api_key
GROQ_MODEL=
```

`POLLINATIONS_API_KEY` ist ein serverseitiger Secret Key und wird nur von der lokalen Vite-Middleware genutzt. Er darf nicht als `VITE_`-Variable ins Frontend gegeben werden. `zimage` ist ein fuer den getesteten Key freigegebenes schnelles Pollinations-Bildmodell.
`CLOUDFLARE_API_TOKEN` ist der serverseitige Fallback fuer KI-Bilder, wenn Pollinations fehlschlaegt. Der Token braucht Zugriff auf Workers AI fuer die angegebene `CLOUDFLARE_ACCOUNT_ID`; `CLOUDFLARE_IMAGE_MODEL` ist standardmaessig `@cf/black-forest-labs/flux-1-schnell`.
`LLM_PROVIDER=gemini` verwendet `GEMINI_API_KEY` und standardmäßig `gemini-2.5-flash` für Spielstandstitel, Galerie-Tags, Sammlungsvorschläge und Tag-Kategorien. Bei Netzwerkfehlern, Zeitüberschreitung, HTTP 429 oder Serverfehlern kann die App dieselbe Anfrage einschließlich Bild an OpenRouter weitergeben. Dafür müssen `LLM_FALLBACK_PROVIDER=openrouter` und ein gültiger OpenRouter-Schlüssel in `LLM_API_KEY` gesetzt sein. Für den Betrieb ausschließlich mit Gemini das Fallback-Feld leer lassen. Ohne Gemini-Schlüssel bleiben die KI-Metadaten bei dieser Einstellung aus. Spielstände funktionieren weiterhin und Bildstimmungs-Themes laufen lokal.

Mit `LLM_PROVIDER=openrouter` oder `openai-compatible` lässt sich ein anderer Hauptanbieter konfigurieren. Nur in diesen Betriebsarten ist Groq als weiterer Ersatz mit explizitem `GROQ_API_KEY` und `GROQ_MODEL` möglich. Alle KI-Schlüssel bleiben auf dem Server.

## Start und Befehle

```bash
# Dev-Server starten
npm run dev

# Production-Build pruefen
npm run build

# Lint ausfuehren
npm run lint

# Keyboard-Smoke-Test
npm run test:smoke

# Alle Vitest-Tests
npm exec vitest run

# Preview-Server starten
npm run preview

# Lokale Audio-Assets generieren
npm run generate:audio
```

Der Dev-Server ist in `vite.config.ts` auf `http://127.0.0.1:5173/` mit `strictPort: true` konfiguriert.

## Einstellungen und Spielziele

[Alle 43 Änderungen mit Prüfwegen](docs/app-ueberarbeitung.md)

- Auf der Startseite öffnet **Einstellungen** die Profilwahl, Schriftgröße, Kontrast, reduzierte Bewegung, Motivfarben, Leerfeld, Brettbeschreibung, Ton und KI. Die Darstellung lässt sich direkt ausprobieren. F8 bleibt der Schnellzugriff. F1 öffnet die Hilfe mit dem freiwilligen 3×3-Probepuzzle.
- **Fotos nur lokal verarbeiten** sperrt in der App die externe Bildanalyse für Spielstandstitel, Galerie-Tags und Gewinneffekte. Die drei Aufgaben lassen sich auch einzeln abschalten. Bildsuche und Prompt übertragen weiterhin Suchtexte. Abbrechen verwirft verspätete Ergebnisse und stoppt die weitere Anbietersuche. Bereits ausgelöste externe Anfragen können weiterlaufen und Kosten verursachen.
- Mit aktiviertem Bildverlauf bleiben bis zu zwölf Suchbegriffe und ausdrücklich gemerkte Prompts lokal verfügbar. Übernehmen, im Eingabefeld bearbeiten oder den Verlauf löschen.
- **Meine Ziele** zeigt beim ersten Öffnen des Tages eine gespeicherte Galerievorlage. Die Auswahl bleibt für den Kalendertag erhalten. Ein Wochenziel zählt von Montag bis Sonntag nur gewonnene Partien ohne Hilfen mit vollständigem Profil im gewählten Raster.
- Für eine Sammlungsrunde ein Raster auswählen und alle passenden Motive oder fünf zufällige starten. Unter **Meine Ziele** geht es nach einem Sieg mit dem nächsten Brett weiter. Eine automatische Sammlung kombiniert einen Tag mit der Bedingung, dass für das Motiv noch kein Gold oder Diamant vorliegt. Die Regel wird beim Öffnen neu ausgewertet.
- Im Zuschnitt schätzt **Prüfen** anhand der Konturen und Farbunterschiede, ob Kacheln schwer zu unterscheiden sind. Der Hinweis ist unverbindlich. Kacheln lassen sich anklicken, per Tastatur verschieben oder ins Leerfeld ziehen.
- In einer Medaillenpartie fragt die App vor der ersten wertungsrelevanten Hilfe nach. Das lässt sich in den Einstellungen abschalten. Die aufklappbare Prognose erklärt die Wege zu Diamant. In der Pause einer Übung lässt sich das aktuelle Brett als separates Zahlentraining mit einem wiederherstellbaren Zwischenstand öffnen.
- Bei aktivierter **Zugfolge** erscheint unter Galerie → Laufdetails → Vergleich die Aufzeichnung als Zahlenbrett mit Zeitleiste, Hilfsereignissen und Einzelschritten. Nach einem Neuladen beginnt die Aufnahme am wiederaufgenommenen Brett. Aufzeichnungen lassen sich dort löschen. Sie benötigen freien Browserspeicher.
- Im Spielstandsfenster helfen die Suche nach Titel oder Raster, die Sortierung und angeheftete Partien. Ein eigener Titel hat Vorrang vor KI-Titeln. Bei 30 Partien nennt die App vor dem Ersetzen die älteste ungeschützte Partie und sichert den Bestand lokal. Ablehnen lässt die neue Partie zunächst ungesichert. Über die Mehrfachauswahl der Galerie lassen sich Motive über mehrere Seiten markieren, gemeinsam verschlagworten oder sammeln.
- Unter Statistik → Weitere Auswertungen können Bilanzfilter an **Diagramme & Trends** übergeben werden. Medaillen und Gesamtübersichten bleiben global. Zusatzaktionen sind die Differenz zwischen Aktionen und Netto-Zügen. Rücknahmen und Wiederholungen stammen aus getrennten Zählern. Bei gespeicherten Vorlagen kann man vom Vergleich aus üben oder einen Rekordversuch starten.

## Lokale Daten

Das Standardprofil nutzt die bisherigen Ordner. Weitere lokale Profile liegen unter `spielerprofile/<UUID>/` mit eigenen Spielständen, Sicherungen und Statistikexporten. Die Profilwahl trennt Spielverläufe auf demselben Gerät und bietet keinen Passwortschutz. Die Zuordnung von Profilnamen zu IDs liegt im Browser. Farbmodus, Musik und Leerfeldstil sind geräteweit. Ziele, Regeln, Suchverlauf, Aufzeichnungen und die Erlaubnis zur Bildanalyse sind profilbezogen im Browser gespeichert.

Neue Abschlüsse werden vor dem Versand in IndexedDB vorgemerkt. Die App verwendet dieselbe ID in Galerie und Statistik und versucht fehlende Schritte beim nächsten Start erneut. Bei gesperrtem Browserspeicher ist diese Wiederaufnahme eingeschränkt. Erst nach beiden Bestätigungen darf der abgeschlossene Spielstand entfallen.

Spielstände wechseln als vollständiger Ordner mit gemeinsamer Versionskennung. Beim Import wird der Ersatz separat aufgebaut und geprüft. Die vorherige Generation bleibt als `spielstaende.previous` bis zum nächsten Import erhalten. Fehlt der aktive Ordner nach einer Unterbrechung, stellt die Middleware die vorherige Generation beim nächsten Zugriff wieder her. JSON-Dateien behalten beim Ersetzen eine Fassung mit Endung `.previous-json`. Bei einem Lesefehler die Meldung prüfen und eine intakte Sicherung wählen.

Lokale Sicherungen können auf Wunsch Darstellung, Bedienung und Audiowerte mitnehmen. Beim Wiederherstellen ist die Übernahme separat wählbar. Zugangsdaten, Sitzungen, Profilnamen, Zugfolgen, Suchhistorie und Ziele sind nicht Bestandteil dieses Pakets.

Die App arbeitet lokal. Die Vite-Middleware in `localApi.ts` verwaltet die Daten direkt im Projektordner:

- `spielstaende/`: bis zu 30 gespeicherte Partien, `__stats.json`, `__gallery.json` und `__collections.json`
- `backups/`: lokale Backup-Dateien mit der Endung `.spbkp`
- `statistik-exporte/`: CSV- und JSON-Dateien aus dem Rohdaten-Explorer
- `public/audio/`: lokale Musik- und Sound-Assets
- `public/fonts/`: eingebundene Fonts

Diese Nutzdaten und Build-Artefakte sind fuer manuelle Bearbeitung tabu, sofern eine Aufgabe das nicht ausdruecklich verlangt.

## Lokale API

Das Frontend übergibt das Profil mit `X-Puzzle-Profile`, für Vorschaubilder per `?profile=`. Ohne Profil gilt der bisherige Speicherort. `GET /api/gallery?compact=1&overview=1` liefert eine verkleinerte Übersicht ohne Originale. `GET /api/saves/:id/board` liest die Brettbelegung, `PATCH /api/saves/:id` ändert Titel oder Anheftung. `GET /api/ai-provider` liefert die Anbieternamen ohne Schlüssel.

Die Frontend-Services greifen ueber lokale API-Routen auf die Middleware zu:

- `/api/saves` zum Erstellen, Laden, Aktualisieren und Löschen von Spielständen.
- Mit `?compact=1` lassen die Liste und die Antworten auf Erstellen, Aktualisieren und Titelvergabe die Zielkennung `challengeTarget.entryId` aus. Die Zielwerte bleiben sichtbar. Beim Fortsetzen liefert `GET /api/saves/:saveId` den vollständigen Spielstand.
- `GET /api/saves/:saveId/preview` liefert das gespeicherte Spielbild in seiner vorhandenen Auflösung. Die Liste nutzt weiterhin kleine Vorschaubilder, die auch als Ersatz dienen, wenn das große Bild fehlt.
- `/api/saves/:saveId/title`: Spielstand-Motiv mit Gemini oder einem OpenAI-kompatiblen LLM betiteln oder einen vorhandenen Titel fuer dasselbe Motiv wiederverwenden.
- `/api/stats`: Statistik laden, zuruecksetzen, Abschluesse aufzeichnen und Rohdaten-Exporte speichern.
- `/api/gallery` lädt, erweitert und bereinigt die Galerie gelöster Motive. Mit `?compact=1` übertragen reine Galerieantworten identische Bilder und Zielkennungen nur einmal. Ohne diesen Parameter bleibt das bisherige Format erhalten.
- `/api/gallery/:entryId/analyze`: Galerie-Motiv mit Gemini oder einem OpenAI-kompatiblen LLM taggen und Sammlungsvorschlaege speichern.
- `/api/gallery/win-effect-tags`: Verkleinerte Motivvorschau waehrend des Spiels fluechtig analysieren, damit passende Gewinneffekte bereits beim Oeffnen des Win-Dialogs bereitstehen.
- `/api/gallery/tags` und `/api/gallery/:entryId/tags`: Tags global bereinigen oder manuell fuer einzelne beziehungsweise mehrere Galerie-Eintraege hinzufuegen und entfernen.
- `/api/gallery/tag-categories`, `/api/gallery/tag-categories/assignments` und `/api/gallery/tag-categories/classify`: Statische und eigene Tag-Kategorien laden, verwalten, manuelle Zuordnungen speichern und unbekannte Tags gebuendelt ueber den bestehenden LLM-Provider klassifizieren.
- `/api/collections`: Bild-Sammlungen laden, erstellen, bearbeiten und mit Galerie-Motiven verknuepfen.
- `/api/image-proxy`: Erlaubte externe Bildquellen fuer Zufallsbild-Provider serverseitig abrufen und als Data-URL an das Frontend geben, wenn Browser-CORS den direkten Download blockiert.
- `/api/backup`: Daten exportieren, importieren und lokale Backup-Dateien verwalten.
- `/api/clipboard`: Clipboard-Hilfen fuer lokale Bild- und Textablage.
- `/api/generated-image`: KI-Motiv aus einem Prompt ueber Pollinations Z-Image Turbo erzeugen, mit Cloudflare Workers AI Flux Schnell als Fallback.
- `/api/music`: Musiktracks anhand des gewaehlten Stils auswaehlen.

Bei Aenderungen an diesen Routen muessen Frontend-Service, Typen und `localApi.ts` gemeinsam angepasst werden.

## Projektstruktur

```text
src/
  app/         App-weite Hooks fuer Hilfe, Fokus, Sessions, Recovery und Shortcuts
  assets/      System-Icons fuer Screens, Kontextmenues und globale UI
  components/  Wiederverwendbare UI-Komponenten
  contexts/    React-Kontexte, aktuell vor allem Theme-Zustand
  motion/      Motion-Komponenten, Tokens, Varianten und Dialog-A11y
  screens/     Start-, Upload-, Crop- und Puzzle-Ansichten
  services/    Puzzle-, Save-, Stats-, Galerie-, Sammlungs-, Backup-, Musik- und Bildprovider-Logik
  styles/      Globale, Komponenten- und Screen-CSS-Dateien
  test/        Vitest-Tests und Test-Setup
  types/       Zentrale TypeScript-Typen
  utils/       Hilfslogik fuer Schwierigkeit, Run-Vergleich und Kontextfenster
  workers/     Solver-Worker
```

Wichtige Einstiegspunkte:

- `src/App.tsx`: zentraler App-Flow, Lazy-Loading, Autosave, Recovery und Screen-Wechsel.
- Der Produktionsbuild lädt die Bildauswahl beim ersten Aufruf. Die Statistik mit Diagrammen wird separat geladen, sobald eine Statistik mit vorhandenen Läufen angezeigt wird.
- Die Motivfarben sind im Tag- und Nachtmodus standardmäßig aktiv. Das Palettensymbol zeigt drei Farbpunkte und speichert die Ein- oder Aus-Einstellung. Im Zuschnitt und im Spiel folgen die Farben dem aktuellen Bild. Galerie und Spielstände folgen der Auswahl.
- Mit F8 und der Suche nach „Motivfarben“ wählst du Dezent (40 %), Harmonisch (70 %, Standard) oder Leuchtend (100 %). Die Auswahl aktiviert die Motivfarben und bleibt im Browser gespeichert. Im Fokusmodus leuchtet der Rahmen schwächer. Bei reduzierter Bewegung entfallen der Farbwechsel über 400 ms und der Lichtimpuls beim Gewinn.
- `src/screens/UploadScreen.tsx`: Workspace fuer Upload, Saves, Statistik, Galerie, Sammlungen und Backups.
- `src/screens/CropScreen.tsx`: Zuschnitt und Puzzle-Konfiguration.
- `src/screens/PuzzleScreen.tsx`: Spielansicht und Puzzle-Interaktion.
- `src/services/PuzzleEngine.ts` verwaltet Spielbrett, Züge, Mischen und Hinweise. Für die Kacheln und die Maussteuerung speichert die Engine nur die Brettmaße. Die Bilddarstellung übernimmt der Renderer.
- `src/services/PuzzleRenderer.ts`: Canvas-Rendering.
- `src/services/PuzzleSolver.ts` und `src/services/ExactPuzzleSolver.ts`: Solver-Logik.
- `localApi.ts`: lokale Dateipersistenz und API-Middleware.

## User Flow

1. Startbildschirm öffnen und über „Spiel starten“ ein Motiv wählen oder die letzte Sitzung fortsetzen.
2. Bild hochladen, Zufallsbild leer oder mit Suchbegriffen laden oder Galerie-/Save-Eintrag wiederverwenden.
3. Motiv zuschneiden und Puzzle-Groesse waehlen; bei neuen Galerie-Wiedereinstiegen laesst sich ein cleaner gespeicherter Startzustand direkt erneut herausfordern, assistierte Startzustaende starten als Uebung ohne Medaille, oder dasselbe Motiv wird komplett neu ueber den Crop-Flow gestartet. Alte Eintraege fallen auf gespeicherten Ausschnitt mit neu gemischten Kacheln zurueck.
4. Eine neue Partie spielen oder in den Galerie-Laufdetails unter „Übersicht“ das gewünschte Startbrett auswählen. Unter den aktuellen Goldzielen einen Medaillenlauf oder eine Übung starten. Die Laufübersicht lässt sich nach Medaillen, Übungen und früheren Regeln filtern. Die erste Spielhilfe zeigt einen kurzen Hinweis. „Übungslauf“ bleibt anschließend auch beim Fortsetzen des Spielstands sichtbar.
5. Ohne Spielhilfen lösen und im Gewinnfenster Medaille, Goldziele und getrennte Bestwerte prüfen. Mit „Startbrett wiederholen“ dieselben Ziele erneut spielen. Bei Spielhilfe bleibt die Partie als Übung spielbar.
6. Neue Galerie-Motive optional automatisch mit KI taggen, fehlgeschlagene Taggings erneut versuchen, eigene Tags im Detail oder gesammelt im Tag-Manager ergaenzen, unpassende KI-Tags dauerhaft entfernen, Tags bereinigen, einzelne Tags direkt oder mehrere Tags ueber kontextuell eingeblendete Chip-Filter und Tagverwaltung als UND-Filter anwenden, per Tag ein neues Online-Motiv suchen und direkt zuschneiden, aehnliche Galerie-Motive oeffnen und Tag-Treffer als Sammlung uebernehmen.
7. Die aktive Bildstimmung faerbt die UI automatisch ein; die lokale Farbanalyse nutzt eine dominante fast-average-color-Basis und kann im Darstellungsbereich zentral fuer UI und bildspezifische Karten auf Standard zurueckgeschaltet werden.
8. Neue Spielstaende erhalten im Hintergrund einen KI-Titel; taucht dasselbe Motiv mehrfach auf, wird der vorhandene Motivtitel wiederverwendet.
9. Spielstaende, Galerie, Sammlungen, Tag-Kategoriezuordnungen und Statistik bei Bedarf als Backup sichern oder wiederherstellen.

### Startbildschirm

„Letzte Sitzung fortsetzen“ öffnet die zuletzt gesicherte Partie, den Zuschnitt oder das zuletzt verwendete Fenster. Bei einer Partie zeigt die Startseite den Namen, die Rastergröße und die Spielzeit. Die animierte Kachelvorschau zeigt das Motiv in einem Beispielraster. Ohne Sitzung ist „Spiel starten“ die Hauptaktion.

Die Medaillen filtern die Galerie. „Nächstes Medaillenziel“ zeigt die Anzahl der Motive für die empfohlene Stufe und öffnet die Medaillenjagd mit allen verbesserbaren Motiven. Unter „Wichtigste Features“ lassen sich die Erklärungen einblenden.

### Bildauswahl

„Spiel starten“ öffnet die drei Bildkarten. Wähle ein Foto aus, ziehe eine Bilddatei ins Fenster oder füge sie mit Strg + V ein. „Direkt starten“ sucht ein Bild zu deinen Suchbegriffen. Ohne Suchbegriffe erhältst du ein Zufallsbild. Im Feld „Bild per Prompt“ startet Enter die Erstellung, Umschalt + Enter fügt einen Zeilenumbruch ein. Alle drei Wege führen zum Zuschnitt.

Die Leiste darunter zeigt Spielstände, Statistik, Galerie und Sammlungen mit den aktuellen Zahlen. Mit Esc verlässt du den geöffneten Bereich. Darunter kannst du Backups exportieren oder importieren. Die App behält die drei neuesten lokalen Backups. Ein bestätigter Import ersetzt den aktuellen Datenstand.

### Spielstände

Wähle eine Partie in der Liste. Die Vorschau zeigt Motiv, Raster, Züge und Zeit. „Weiterspielen“ öffnet die Partie pausiert. „Löschen“ bezieht sich auf die ausgewählte Partie, „Alle löschen“ auf alle Seiten. Beide Aktionen fragen vor dem Löschen nach. Pro Seite erscheinen bis zu fünf Partien.

In der Liste wechseln ↑ und ↓ die Auswahl. Pos1 und Ende springen zur ersten und letzten Partie der Seite. Mit → gelangst du zu „Weiterspielen“ und weiter zu „Löschen“, mit ← zurück zur Liste. Strg + Pos1 fokussiert „Weiterspielen“. V fokussiert „Zur Auswahl“, Esc führt zur Bildauswahl zurück.

### Statistik

Das Dashboard vergleicht Siege, Bestzeiten und den Anteil der Siege ohne Hilfe für alle vier Stufen. Die zuletzt gespielte Stufe ist vorausgewählt. Wähle eine Zeile oder „Alle Stufen“, um die Verteilung und den letzten Lauf zu sehen. Bei älteren Läufen ohne Detaildaten steht „Ohne Profil“. Die Prozentwerte beziehen sich auf alle Siege der Auswahl.

Unter „Diagramme und Verteilungen“ vergleicht „Dein letzter Lauf“ den jüngsten Abschluss mit dem vorherigen Lauf derselben Stufe. Die beiden Vorschauen zeigen die beteiligten Motive. Alternativ kannst du die persönlichen Stufenrekorde, den Durchschnitt aller früheren Abschlüsse der Stufe oder die letzten bis zu zehn davon wählen. „Gleiches Motiv“ und „Gleiches Startbrett“ suchen den jeweils jüngsten passenden früheren Lauf. Beim Startbrett müssen auch Motiv und Zuschnitt übereinstimmen. Läufe mit Hilfen zählen mit. Unter „Alle Spielhilfen vergleichen“ findest du die einzelnen Hilfen. Fehlende Detailwerte bleiben auch beim Durchschnitt offen.

„Verlauf für …“ öffnet den Verlauf mit der gewählten Stufe und dem gesamten Zeitraum. „Vergleichsmatrix öffnen“ führt direkt zur Matrix in den Rohdaten. „Weitere Auswertungen“ öffnet deine Puzzle-Bilanz. Filtere die gespeicherten Abschlüsse nach Stufe, Zeitraum und Spielen ohne Hilfen. Die letzten 7 oder 30 Kalendertage schließen heute ein. Die Gesamtspielzeit summiert die Lösungszeiten. Aktive Tage sind Tage mit mindestens einem Abschluss.

Die beiden Rekordkarten öffnen die schnellste Partie und die Partie mit den wenigsten Zügen in der Auswahl. Über das Ringdiagramm oder die zugehörigen Schaltflächen öffnest du die passenden Partien. Läufe ohne Profil bleiben separat ausgewiesen.

„Deine Entwicklung“ zeigt ab der ersten Partie Zeit, Spielzüge, Rücknahmen, Spielhilfen, Aktionen pro Minute oder Zusatzaktionen. Wähle eine Stufe aus der gefilterten Bilanz und die letzten 5, 10, 20, 50 oder alle Partien. Die neueste Partie steht rechts. Ab zwei Partien werden zwei gleich große Gruppen mit höchstens fünf Partien je Gruppe verglichen. Überzählige ältere Partien bleiben im Diagramm. Die vier Karten vergleichen die durchschnittliche Zeit, die Spielzüge und Rücknahmen pro Partie sowie die Anzahl der Partien mit Hilfen.

Wechsle zwischen Säulen und Linie oder öffne das Vollbild. Gold markiert den besten angezeigten Wert. Der Trend mittelt die aktuelle und bis zu zwei vorherige Partien, der gestrichelte Durchschnitt berücksichtigt alle verfügbaren Messwerte im Diagramm. Fehlende Werte erscheinen als Lücken. Spielhilfen zählen Hinweise, Auto-Züge und erfasste Aktivierungen von Geisterbild und Heatmap. Bewege den Mauszeiger über einen Lauf oder fokussiere ihn für eine Vorschau. Ein Klick oder Enter öffnet die Laufdetails. Die Hinweise zur Entwicklung entstehen lokal.

Über „Diagramme und Verteilungen“ gelangst du zu den Diagrammen und zur Laufanalyse. Die Stufenauswahl dort gilt für Laufarten und Laufanalyse. Der Pfeil neben der Überschrift führt zurück zur gefilterten Bilanz. Die vier Statistikansichten bleiben unten erreichbar.

Die Filter bleiben beim Scrollen sichtbar. Bei aktiven Einschränkungen erscheint „Filter zurücksetzen“, bei wenig Platz als Pfeil im Kreis. Das Zurücksetzen in „Diagramme & Trends“ entfernt auch übernommene Bilanzfilter aus dem Diagramm. Die Auswahl in der Bilanz bleibt erhalten.

„Diagramme & Trends“ bietet neun Diagramme. Die Navigation liegt links, bei kleinen Fenstern oberhalb der Diagramme. Stufe und Laufart greifen vor der Auswahl der letzten 12, 30 oder 60 Läufe. Alternativ sind alle Läufe oder die letzten 30 Kalendertage aufrufbar. Die Verteilung hat einen eigenen Zeitraum und Messwert und kann gleich breite Intervalle anzeigen. Als Messwerte stehen Zeit, Aktionen, Netto-Züge und Korrekturen zur Verfügung. „Vollbild“ blendet die umgebende Navigation aus. Über „Läufe ansehen“ oder einen Klick ins Diagramm sind Laufdetails erreichbar.

Der Fortschritt vergleicht zwei aufeinanderfolgende Gruppen derselben Stufe. Effizienz stellt Zeit und Netto-Züge gegenüber. Spielweise zählt Hilfen je Lauf mit Profil. Aktivität und Medaillen zeigen zwölf Wochen ab Montag mit blätterbaren Zeitfenstern. Rekorde gelten innerhalb der gewählten Läufe. Motive vergleicht Mediane nach Galerie-Tags. Läufe mit mehreren Tags zählen einmal pro Tag. Fortschritt, Rekorde und Motive wählen beim Einstieg aus „Alle vergleichen“ die meistgespielte Stufe. Fehlende oder nicht eindeutig zuordenbare Galerieeinträge können zu Lücken bei Tags und Medaillen führen.

Der Verlauf nummeriert die Läufe chronologisch. Die gestrichelte Linie zeigt den gleitenden Durchschnitt der letzten 5, 10 oder 20 Werte je Stufe, sobald genügend Werte vorliegen. Mit „Bestwert“, „Median“ und „Höchstwert“ blendest du einzelne Hilfslinien ein oder aus. Die Zahl der Läufe liefert bei Fokus oder mit dem Mauszeiger weitere Informationen zum Diagramm. Die Datenpunkte zeigen weiterhin Datum, Zeit, Aktionen und gegebenenfalls Medaillen.

Mit ↑ und ↓ wechselst du den Fokus zwischen den Stufen, mit Enter wählst du eine aus. V fokussiert „Zur Auswahl“. Esc schließt die Statistik. „Statistik löschen“ öffnet eine Rückfrage und lässt Spielstände und Galerie unberührt.

### Bildzuschnitt

„Ausschnitt“ zeigt den Teil des Fotos, der später auf dem Spielbrett liegt. Die dunklen Ränder gehören zur Vorschau. Ziehe das Foto zum Verschieben und nutze den Regler oder das Mausrad zum Zoomen. „Komplettes Bild“ übernimmt das ganze Motiv im ursprünglichen Seitenverhältnis. Beide Modi erlauben Drehungen in 90-Grad-Schritten.

Wähle unten eine Schwierigkeit von 3 × 3 bis 6 × 6 und drücke „Spiel starten“. Mit B fokussierst du die Vorschau. Dort verschieben die Pfeiltasten den Ausschnitt, Plus und Minus zoomen, Q und E drehen, R setzt zurück und Enter startet die Runde. Bei Zufallsbildern kannst du die Suchbegriffe ändern und ein anderes Bild laden.

### Spielansicht

Unter „Darstellung anpassen“ lässt sich die Markierung des Leerfelds auf „Dezent“, „Standard“ oder „Kontrastreich“ stellen. Die Wahl bleibt lokal im Browser erhalten und zählt nicht als Spielhilfe. Die leuchtende Kante zeigt beim Überfahren einer verschiebbaren Kachel die Zugrichtung an. Nach einem Zug leuchtet das neue Leerfeld kurz auf. Bei reduzierter Bewegung bleiben die Markierungen statisch.

„Fokusmodus“ in der Kopfzeile vergrößert den Platz für das Brett. Auf schmalen Bildschirmen zeigt das Symbol mit zwei diagonalen Pfeilen diese Funktion. „Fokus beenden“ bringt die vollständige Bedienung zurück. Der Wechsel zählt nicht als Spielhilfe. Die Taste B setzt weiterhin den Tastaturfokus auf das Brett.

Der Rahmen folgt der Motivpalette. Beim Überfahren heben sich alle Kacheln leicht an. Bewegliche Teile steigen stärker auf und erhalten einen leuchtenden Rand. Richtig platzierte Teile schimmern grün. Das Leerfeld hellt sich auf. Beim Verschieben gleiten die Teile mit einem Schatten ins Leerfeld. Richtige Platzierungen leuchten kurz auf. Beim Abschluss verschmelzen die Kacheln zum vollständigen Bild. Bei reduzierter Bewegung im Betriebssystem erscheinen die Zustände direkt.

Auf breiten Bildschirmen stehen Zeit, Züge, Pause, Hinweise und Zugverlauf links neben dem Brett. Rechts findest du Zielbild, strategischen Fokus, Musikquelle und die vier Ansichtswerkzeuge. Bei schmalen Fenstern liegen die Spielaktionen direkt am Brett, das Zielbild folgt darunter.

- Öffne die Rastergröße für Rundendetails, Zielvergleich, Fortschritt und die Erklärung zum Hinweis.
- Bei aktivem Geisterbild oder aktiver Heatmap öffnet „Darstellung anpassen“ die zugehörigen Optionen.
- Mit Tab wechselst du zwischen Aktionen und aufklappbaren Bereichen. Enter öffnet einen Bereich, Esc schließt ihn bei aktivem Fokus. B bringt dich zum Brett zurück, P pausiert die Runde. F1 öffnet die Hilfe und F8 die Schnellaktionen.

## Entwicklungshinweise

- Bestehende deutsche UI-Texte beibehalten, sofern kein Rewriting gewuenscht ist.
- Persistierte Daten defensiv lesen, damit alte Spielstaende, Statistik-, Galerie-, Sammlungs- und Backup-Dateien weiter funktionieren.
- Neue Partien können sofort Medaillen gewinnen. Bronze erfordert einen Abschluss ohne Spielhilfen, Silber ein erreichtes Ziel, Gold beide Ziele und Diamant zusätzlich mindestens 15 % Verbesserung bei Zeit oder Netto-Zügen. Gleichstand zählt bei allen Grenzwerten.
- Die Goldziele für typische Startbretter sind 55 Züge und 1:20 (3×3), 125 Züge und 3:00 (4×4), 220 Züge und 5:00 (5×5) sowie 340 Züge und 7:30 (6×6). Die Startstellung passt die Grundwerte um bis zu 25 % an. Eine bekannte Zuguntergrenze hat Vorrang.
- Neue Medaillenziele werden mit dem Spielstand gespeichert und gelten auch bei Wiederholungen derselben Serie. Zeit- und Zugbestwerte werden getrennt aus Läufen ohne Spielhilfe für dasselbe Motiv, Raster, denselben Zuschnitt und dieselbe Startstellung ermittelt. Frühere Medaillen bleiben gültig. Bereits laufende ältere Zielpartien behalten ihre gespeicherten Regeln.
- Solver-, Canvas- und Worker-Aenderungen immer gegen `PuzzleState`, `Tile`, Worker-Protokolle und Tests pruefen.
- UI-Aenderungen sollten vorhandene CSS-Struktur, Icon-Komponenten und Motion-Bausteine wiederverwenden.
- Fuer groessere oder riskantere Aenderungen vorab klaeren, ob ein eigener Git-Branch sinnvoll ist.
- Bei Struktur-, Workflow-, Befehls-, Persistenz- oder Architektur-Aenderungen auch `AGENTS.md` pruefen und bei Bedarf aktualisieren.

## Feedback und Mitmachen

Verbesserungsvorschlaege sind willkommen. Wenn du einen Bug findest, eine Idee hast oder Feedback zu Bedienung, Design, Barrierefreiheit, Performance oder Code-Struktur geben moechtest, erstelle am besten ein GitHub Issue.

Konkrete Code-Aenderungen koennen ueber einen Pull Request vorgeschlagen werden. Bitte beschreibe kurz, was geaendert wurde und warum die Aenderung hilfreich ist.

## Verifikation

Zusätzliche Prüfungen nach `npm install` mit Node 22 und lokalem Microsoft Edge für die Browsertests

- `npm run check:api` prüft die Typen der Middleware.
- `npm run test:api` arbeitet in einem temporären Verzeichnis. Geprüft werden unter anderem Speichergrenze, beschädigte Daten, getrennte Profile, doppelte Abschlüsse und abgebrochene Importe.
- `npm run test:win` startet einen eigenen Vite-Server mit temporären Daten, zieht die letzte Kachel und prüft das gespeicherte Ergebnis.
- `npm run build` und danach `npm run test:screens` prüfen die Produktionsansichten mit 25, 250 und 1.000 synthetischen Läufen bei 1280, 1920 und 390 Pixeln. Screenshots und Messwerte liegen unter `output/browser-check/`. Die Zeiten in Millisekunden enthalten Browser- und Wartezeiten. Der Speicherwert ist der JavaScript-Heap in MiB. Zwölf verschiedene Motive werden wiederverwendet. Die Messung simuliert die API und dient der Funktionskontrolle, nicht dem Vergleich der Gerätegeschwindigkeit.

Fuer reine Dokumentationsaenderungen ist normalerweise kein Build noetig. Fuer Codeaenderungen gilt:

- Mindestens `npm run build` ausfuehren.
- Nach TypeScript-/React-Aenderungen moeglichst `npm run lint` ausfuehren.
- Bei Tastatur-/Fokuslogik `npm run test:smoke` ausfuehren.
- Bei Galerie-, Replay- oder Run-Vergleichslogik passende Vitest-Dateien unter `src/test/` ausfuehren.
- Bei API-/Persistenz-Aenderungen nach Moeglichkeit einen kurzen manuellen Dev-Server-Test machen.

## Lizenz

In diesem Repository ist aktuell keine separate Lizenzdatei hinterlegt.
