# AGENTS.md

## Zweck
- Diese Datei gibt Arbeitsregeln fuer Codex und andere Coding-Agents in diesem Repository.
- Halte Aenderungen klein, nachvollziehbar und kompatibel mit dem bestehenden React-, TypeScript- und Vite-Setup.

## Projektueberblick
- App-Typ: Schiebepuzzle-Web-App mit Startscreen, Bild-Upload, Zufallsbild, KI-generiertem Prompt-Bild, Crop, Spielansicht, Pause mit verdecktem Board, Hinweisen, adaptiver Geisteransicht, Solver, Statistik, Galerie, Live-Challenge-Zielvergleich, dauerhaften Challenge-Medaillen, interaktivem KI-Tag-System, manuellen und dauerhaft abgelehnten KI-Tags, tag-basierten Partikeleffekten beim Gewinn, Gemini-Tagging, Gemini-Spielstandstiteln, sentiment-basiertem Bild-Theme, Sammlungen, Backup und Musik.
- Frontend: React 18 + TypeScript.
- Animationen: `motion` / `motion/react` plus `@react-spring/web` fuer federnde Zahlen- und Karten-Mikrointeraktionen.
- Statistik-Charts: `recharts` fuer responsive Donut- und Line-Charts.
- Icons: `lucide-react` fuer React-SVG-Icons, plus kuratierte lokale SVGs unter `src/assets/system/`.
- Build, Dev-Server und Tests: Vite, TypeScript, Vitest und ESLint.
- Lokale API: `localApi.ts` wird ueber `vite.config.ts` als Vite-Plugin eingebunden.
- Persistenz: Spielstaende, Statistik, Galerie und Sammlungen liegen lokal unter `spielstaende/`; Backups liegen unter `backups/`.
- Dev-Server: `vite.config.ts` nutzt `127.0.0.1:5173` mit `strictPort: true`.

## Wichtige Pfade
- `server/storage.ts` verwaltet Schreibvorgänge pro Profil, temporäre Ordner, vorherige Generationen und gemeinsame Kennungen für Metadaten und Fortschritt. Die API arbeitet unter `withStorage` im aktiven Profil. Bei langsamen KI-Aufrufen Lese- und Schreibphase trennen und Änderungen dazwischen berücksichtigen.
- `src/app/playerProfile.ts` liefert den Profilnamen im Speicher und die Einstellungen. Die Standardordner bleiben erhalten, weitere Profile liegen in `spielerprofile/<UUID>/`. Die Browserdaten für Aufnahme, Ziele und Sitzungen sind profilbezogen. `pendingCompletion.ts` hält ausstehende Siege in IndexedDB. Statistik und Galerie müssen dieselbe Abschluss-ID verwenden. Spielstand erst nach beiden Bestätigungen löschen.
- `PlayerHub.tsx`, `Goals.tsx`, `PracticeBoard.tsx` und `Recording.tsx` liegen in `src/components/`. Einstellungen, Tagesbrett, Wochenziel, Runden, Training und Aufnahmen verwenden die bestehende Spiellogik oder getrennte Übungsbretter. `src/services/motifPreview.ts` enthält Bildauswahl, Zuschnitt für die Statistik und Kachelprüfung.
- Die kompakte Galerievorschau mit `overview=1` dient der Startseite. Vor einer Wiederholung die vollständige Galerie auflösen. Kurzkennungen der Übersicht dürfen nicht in Spielregeln oder Sicherungen gelangen. `historyCsv.ts` trennt den Einzellaufexport vom Bericht.
- `src/App.tsx`: zentraler App-Flow, Lazy-Loading der Screens, Session-Handling, Autosave, Recovery, Save-/Stats-/Gallery-Refresh und Screen-Wechsel.
- Vite teilt den Build anhand der dynamischen Importe auf. Die Bildauswahl und `UploadStatsVisualReport.tsx` bleiben separat ladbar. Beim Prüfen des Startpakets auch die tatsächlich geladenen Skripte im Produktionsbuild beachten.
- `src/app/`: app-weite Hooks und Hilfen fuer Command Palette, Hilfesystem, Recovery, Last-Session, Crop-Drafts, Fokus- und Tastatursteuerung.
- `src/components/GlobalHelpOverlay.tsx` und `CommandPalette.tsx` teilen sich `src/styles/components/quick-dialog.css`. F1 zeigt ein Thema aus `helpRegistry.ts`, F8 trennt Aktionen und Musikstile im responsiven Raster. Die Suche umfasst jeweils auch die ausgeblendeten Themen oder Gruppen.
- `src/screens/StartScreen.tsx`: Einstieg, Schnellaktionen und Fortsetzen der letzten Sitzung. Das Panorama liegt in `src/assets/start-panorama.webp`, das Layout in `src/styles/screens/start.css`.
- `src/screens/UploadScreen.tsx` und `src/screens/upload/`: Upload-Dashboard, gespeicherte Spiele, Statistik, Galerie, Sammlungen, Backup-Import/-Export und Workspace-Fenster. Die Bildauswahl nutzt die gemeinsame Kopfzeile aus `src/styles/screens/start.css`, das Raster in `src/styles/screens/upload-selection.css` und die drei lokalen Kartenmotive `src/assets/selection-*.webp`.
- `src/screens/upload/UploadBackupBrowserDialog.tsx` und `src/styles/screens/upload-backups.css` zeigen „Sichern“ und „Wiederherstellen“. Die Kartenauswahl öffnet erst über „prüfen“ die Importbestätigung. Vor dem Löschen wird die Datei im Dialog bestätigt.
- `src/screens/upload/UploadSavedGamesPanel.tsx` und `src/styles/screens/upload-saves.css` zeigen bis zu fünf Spielstände je Seite und die Vorschau der ausgewählten Partie. Die globale Aktionsleiste wird im geöffneten Spielstandsfenster über ein Portal innerhalb des Dialogs eingebunden.
- `src/app/useSaveTitles.ts` koordiniert automatische und manuelle Titelanfragen für Spielstände. Die Sammelaktion berücksichtigt alle Seiten. Bei Gemini als Hauptanbieter aktiviert nur `LLM_FALLBACK_PROVIDER=openrouter` mit `LLM_API_KEY` den Wechsel zu OpenRouter bei vorübergehenden Fehlern. Die KI-Metadaten nennen den tatsächlich antwortenden Anbieter. Der Titelstatus und bei älteren Spielständen das genaue Standardnamensformat bestimmen, welche Titel fehlen.
- Die große Spielstandsvorschau lädt nur für die gewählte Partie das gespeicherte `croppedImage` über `GET /api/saves/:saveId/preview`. Das kleine `previewImage` bleibt für Liste und Fehlerfall erhalten. `src/components/RecoveryResumeDialog.tsx` nutzt dieselbe Vorschau mit Rückfall auf `previewImage`. Die Entscheidung über die Wiederaufnahme bleibt in `src/App.tsx`.
- `src/screens/upload/UploadStatsOverview.tsx`: Stufenvergleich und letzter Lauf. `UploadStatsVisualReport.tsx` verwaltet die Auswahl und die Navigation von „Weitere Auswertungen“ über die Kennzahlen zu „Diagramme und Verteilungen“. `src/styles/screens/upload-stats.css` hält die Navigation sichtbar und begrenzt das Scrollen auf die aktuelle Auswertung.
- „Diagramme & Trends“ nutzt die Navigation im Statistikbericht und die Zusatzansichten in `src/screens/upload/RunCharts.tsx`. `runChartData.ts` ordnet Galerieläufe anhand der ID oder passender Laufwerte mit höchstens 60 Sekunden Abstand zu. Stufe und Laufart vor der zeitlichen Begrenzung anwenden. Layout in `src/styles/screens/run-charts.css`, Tests in `src/test/runCharts.test.tsx`.
- `PuzzleBalance.tsx` zeigt unter „Weitere Auswertungen“ die gefilterte Bilanz und die Laufdetails. `balanceData.ts` filtert den neuesten zuerst sortierten Verlauf. `Development.tsx` und `developmentData.ts` wählen daraus eine Stufe und das Anzeigefenster, zeigen die neueste Partie rechts und vergleichen zwei gleich große Gruppen mit höchstens fünf Partien je Gruppe. Die Bilanzfilter lassen sich in `UploadStatsVisualReport.tsx` ausdrücklich auf die Diagramme übertragen. Layout in `src/styles/screens/puzzle-balance.css` und `development.css`, Tests in `src/test/puzzleBalance.test.tsx`.
- `StatsControls.tsx` enthält die kompakte Überschrift mit Zurück-Pfeil und die gemeinsame Aktion zum Zurücksetzen der Filter. Die Filterzustände bleiben in der jeweiligen Statistikansicht. Gemeinsame Stile stehen in `upload-stats.css`.
- `UploadStatsRunComparison.tsx` verwendet den Galerieindex aus `runChartData.ts`. Direkte Vergleiche und Mittelwerte beziehen sich auf frühere Abschlüsse derselben Stufe. Für dasselbe Startbrett müssen Motiv, Zuschnitt und Brett übereinstimmen. Tests in `src/test/statsRunComparison.test.tsx`.
- `src/screens/upload/UploadStatsMedals.tsx` zeigt die Medaillen-Aufstiege mit Motivliste und Serienvergleich. `UploadMedalStatsUtils.ts` gruppiert die Galerieeinträge und liefert die Bilder und Vergleichswerte.
- Unter „Rohdaten & Details“ teilen sich `UploadStatsDifficultyTable.tsx`, `UploadStatsHistorySection.tsx` und `UploadStatsComparisonMatrix.tsx` die kompakte Kopfzeile aus `UploadStatsSection.tsx`. Die Exportaktionen bleiben in `UploadStatsVisualReport.tsx`. Die Einzellauf-Tabelle hat 12 Läufe pro Seite und im Vollbild 16. `historyFilters.ts` filtert nach der Stufenauswahl für Tabelle und CSV mit der Medaillenzuordnung aus dem Verlauf. Die Navigation bleibt außerhalb von `.raw-scroll`.
- `src/screens/upload/UploadGalleryPanel.tsx` steuert Auswahl und Filter der Galerie. `GalleryGrid.tsx` und `src/styles/screens/gallery-grid.css` zeigen die Tag-Suche, Seitenauswahl und das Motivraster. `GalleryMotifTagsDialog.tsx` bearbeitet die Tags eines einzelnen Motivs über alle zugehörigen Läufe. `UploadGalleryCard.tsx` zeigt das ausgewählte Originalbild mit Vorschau als Ersatz sowie Motivinfos und Aktionen. Die Galerie verwendet die gemeinsame Kopfzeile und `src/styles/screens/upload-gallery.css`.
- `src/screens/upload/UploadGalleryTagManagerDialog.tsx` und `src/styles/screens/gallery-tags.css` zeigen Kategorien, Tag-Liste und Motivvorschau. Die Checkboxen steuern den UND-Filter unabhängig vom angezeigten Tag. Neue Kategorien werden direkt beim angezeigten Tag angelegt und diesem zugeordnet.
- `src/screens/upload/UploadGalleryDetailDialog.tsx` zeigt die Laufdetails für Galerie, Statistik und Sammlungen. `galleryRunSelection.ts` ordnet der gewählten Serie die erlaubten Starts zu. `GalleryRunComparison.tsx` vergleicht einen Lauf mit Zielen oder einem zweiten Lauf des Motivs, auch über Rastergrenzen hinweg. Die Motivaktionen und das Dialoglayout stehen in `src/styles/screens/upload-run-details.css`.
- `src/screens/upload/UploadCollectionPickerDialog.tsx` zeigt die Sammlungsauswahl in Galerie und Statistik. `UploadCollectionDisplayUtils.ts` liefert die Vorschauen und Motive je Sammlung. Das Raster und die Aktionsleiste stehen in `src/styles/screens/upload-collection-picker.css`.
- `src/screens/upload/UploadCollectionsPanel.tsx` zeigt die Sammlungsliste, sechs Motive pro Seite und die festen Aktionen für das ausgewählte Motiv. `UploadWorkspaceSideNav.tsx` stellt die gemeinsame Bereichsnavigation bereit. Das Layout steht in `src/styles/screens/upload-collections.css`.
- `src/screens/CropScreen.tsx`: Zuschnitt, Transform und Puzzle-Konfiguration. Die Panorama-Vorschau in `src/styles/screens/crop.css` verwendet dieselben Ausschnittmaße wie der Export in `src/services/CropService.ts`. Die gemeinsame Kopfzeile von Start, Bildauswahl, Spielständen und Zuschnitt liegt in `src/components/StartScreenBrand.tsx`.
- `src/screens/PuzzleScreen.tsx` und `src/screens/puzzle/`: Spielansicht, Panels, Kontextmenü, Tastaturkürzel und Solver-Worker-Hooks. Das responsive Raster und die zugehörige Kopfzeile stehen in `src/styles/screens/puzzle-layout.css`, die Basisstile in `src/styles/screens/puzzle.css`.
- `src/components/`: wiederverwendbare UI wie `CommandPalette`, `GlobalHelpOverlay`, `WinDialog`, `ThemeSwitcher`, Toasts, Recovery-Dialog und Icon-Komponenten.
- `src/components/WinDialog.tsx` und `src/styles/components/windialog.css` zeigen das gelöste Motiv, den Zielvergleich, den aufklappbaren Stufenvergleich und die feste Aktionsleiste. Die Medaillenziele stammen aus `src/utils/galleryChallenge.ts`. `GalleryChallengeStartDialog.tsx` verwendet dieselbe Erreichbarkeitsprüfung und die beste Medaille der angeforderten Serie.
- `src/components/CompactContextMenu.tsx` verteilt Befehlsgruppen auf bis zu zwei Spalten. `src/styles/components/context-menu.css` regelt den Wechsel zur einspaltigen Ansicht. Bestätigungen und Rückmeldungen verwenden `confirm-window.css` und `feedback.css` im gleichen Stilordner.
- `src/contexts/ThemeContext.tsx`: Theme-Zustand inklusive aktivierbarem Emotion-Theme.
- Die Intensität der Motivfarben wird über F8 in `src/App.tsx` gewählt und im ThemeContext unter `puzzle-theme-intensity` lokal gespeichert. `src/styles/emotion-theme.css` leitet Verläufe und Lichtschein je Fenster ab. Die Oberfläche verwendet `--motif-color`, `--motif-primary` und `--motif-glow` aus der Motivpalette. Die Arbeitsfenster von Galerie und Spielständen beziehen diese Farben vom ausgewählten Motiv über `useUploadImagePalette`. `start.css` leitet lesbare Akzente für beide Modi ab.
- `src/motion/`: gemeinsame Motion-Komponenten, Varianten, Tokens und Dialog-A11y-Hooks.
- `upload-selection.css` definiert den gemeinsamen Hover-Effekt der drei Bildkacheln. Die Kacheln für Zufallsbild und Prompt sind Formulare mit eigener Tastaturbedienung.
- `src/services/PuzzleEngine.ts` verwaltet Spielbrett, Züge, Mischen, Heuristiken und Hinweise. `getBoardSize()` liefert die Maße für Bildausschnitte und Zeigerpositionen ohne zusätzliche Zeichenfläche. Diese Zuordnung prüft `src/test/puzzleImageMemory.test.ts`.
- `src/services/PuzzleStateService.ts`: Persistierbare Puzzle-Fortschritte, Move-/Redo-History und Run-Metriken.
- `src/services/PuzzleRenderer.ts`: Canvas-Rendering, Kachelkanten, Schatten und Lichtimpulse. Der Fokusmodus in `PuzzleScreen.tsx` ist unabhängig vom Tastaturfokus. Rahmen und Abschlussbild folgen dem tatsächlichen Canvas-Maß. In der Pause bleibt auch der Motivhintergrund verborgen.
- `src/services/PuzzleSolver.ts`: Solver-Logik.
- `src/services/ExactPuzzleSolver.ts` und `src/workers/exact-puzzle-solver.worker.ts`: exakte Solver-Variante und Worker.
- `src/workers/puzzle-solver.worker.ts`: Worker fuer rechenintensive Solver-Aufgaben.
- `src/services/SaveService.ts`, `StatsService.ts`, `GalleryService.ts`, `CollectionService.ts`, `BackupService.ts`, `MusicService.ts`: Frontend-Zugriff auf lokale `/api/*`-Routen.
- `src/services/ImageThemeService.ts`: lokale Farbanalyse, lokale Stimmungsklassifikation und intensive semantische Theme-Paletten fuer Bilder.
- `src/services/tagCategories/`: gemeinsame statische Tag-Taxonomie, Kategorie-Typen und lokale Resolverlogik fuer statische, KI-gelernte, dynamische und manuelle Zuordnungen.
- `src/services/RandomImageService.ts`, `PromptImageService.ts` und Provider-Dateien wie `NasaImageProvider.ts`, `MetMuseumImageProvider.ts`, `PicsumImageProvider.ts`, `OpenverseImageProvider.ts`, `LoremFlickrImageProvider.ts`, `FlickrImageProvider.ts`, `UnsplashImageProvider.ts`, `PixabayImageProvider.ts`, `PexelsImageProvider.ts`, `WikimediaImageProvider.ts`, `SmithsonianImageProvider.ts`, `ArtInstituteImageProvider.ts`, `ClevelandMuseumImageProvider.ts`, `GeneratedImageProvider.ts`: Zufallsbild-, Tag-Suchbild- und Prompt-Bild-Quellen. Die Zufallsbildauswahl mischt per Provider-Coordinator pro Anfrage gewichtet zufaellig und nutzt kurzlebige Cooldowns fuer fehlgeschlagene Anbieter.
- `src/services/AudioService.ts`, `MusicPlaybackController.ts`, `services/music/` und `musicStyles.ts`: lokale und externe Musikauswahl, Fallback-Tracks und Wiedergabezustand.
- `src/components/ThemeSwitcher.tsx` öffnet Wiedergabe und Stilwahl als Dialoge mit `MusicVolumeControl.tsx` und `MusicStylePicker.tsx`. Das Layout steht in `src/styles/components/music-style-picker.css`. Die Musik nutzt direkte Audioelemente ohne CORS-Anforderung. `src/test/musicPlayback.test.ts` prüft Zeitlimits, Ersatzquellen und Lizenzen.
- `src/services/api/apiClient.ts`: gemeinsamer Fetch-/Fehler-Wrapper fuer Frontend-API-Calls.
- `src/services/api/galleryTransport.ts` bündelt Bilder und Zielkennungen für Galerieantworten mit `?compact=1`. Nur der Transport verwendet Indizes. Dateien, Backups und Spielregeln verwenden weiterhin die vollständigen Werte.
- `SaveService.ts` fordert kompakte Spielstandsübersichten ohne Zielkennung an. Zum Fortsetzen immer `progress.challengeTarget` des vollständig geladenen Spielstands verwenden. `listSaveCatalog('metadata')` liest bei strukturierten Spielständen nur die Metadaten für Titelabgleich, Aufbewahrung und die Vorauswahl beim Export.
- `localApi.ts`: lokale Dateipersistenz und API-Routen fuer Saves, Stats, Galerie, Sammlungen, Backup, Clipboard und Musik.
- `src/types/index.ts`: zentrale Typdefinitionen.
- `src/utils/`: Hilfslogik fuer Puzzle-Schwierigkeit, Run-Vergleich und Context-Window.
- `src/utils/galleryChallenge.ts`: zentrale Medaillenregeln, Medaillen-Rangfolge und Challenge-Formatierung.
- `src/utils/puzzleEstimates.ts` berechnet die Startbrett-abhängigen Goldziele, Serien-IDs und getrennten Bestwerte. Die älteren Schätzfunktionen werden für archivierte Zielserien weiterhin gelesen.
- `src/styles/`: globale und screen-/component-spezifische CSS-Dateien.
- `src/assets/system/`: kuratierte SVG-Icon-Sets fuer Kontextmenues und lokale Spezial-Icons; Screen-Icon-Komponenten koennen Lucide-Icons kapseln.
- `public/audio/` und `public/fonts/`: statische Audio- und Font-Assets.
- `src/test/`: Vitest-Tests und Test-Setup.
- `scripts/generate-audio-assets.mjs`: Generierung lokaler Audio-Assets.

## Arbeitsregeln
- Bei deutschen Texten sind IMMER die echten Umlaute ä, ö und ü zu verwenden; die Schreibweisen ae, oe und ue sind nicht zulässig.
- Vor groesseren Aenderungen die betroffenen Datenfluesse lesen, nicht nur die UI-Datei.
- Aenderungen an App-Flows immer gegen `src/App.tsx`, die betroffenen Hooks in `src/app/` und die jeweiligen Screen-Props pruefen.
- Aenderungen an Spielmechanik immer gegen `PuzzleEngine`, `PuzzleStateService`, `PuzzleSolver`, `ExactPuzzleSolver`, Worker-Protokolle und betroffene Typen pruefen.
- Aenderungen an Save-/Stats-/Gallery-/Collections-/Backup-Features immer auf Frontend-Service, `src/types/index.ts` und `localApi.ts` abstimmen.
- Bestehende API-Pfade (`/api/saves`, `/api/saves/:saveId/title`, `/api/stats`, `/api/gallery`, `/api/gallery/:entryId/analyze`, `/api/gallery/win-effect-tags`, `/api/collections`, `/api/image-proxy`, `/api/backup`, `/api/clipboard`, `/api/generated-image`, `/api/music`) nur aendern, wenn Frontend und lokale API gemeinsam angepasst werden.
- Bei persistierten Formaten rueckwaertskompatibel bleiben; bestehende Saves, `__stats.json`, `__gallery.json`, `__collections.json` und `.spbkp`-Backups muessen weiter defensiv gelesen werden.
- `dist/`, `node_modules/`, `spielstaende/`, `backups/`, `preview.*.txt`, temporaere Dateien und Office-Lockdateien nicht manuell bearbeiten, ausser die Aufgabe verlangt es explizit.
- Bestehende deutsche UI-Texte beibehalten, sofern kein ausdrueckliches Rewriting gewuenscht ist.
- Bei UI-Aenderungen bestehende CSS-Struktur unter `src/styles/` sowie Icon-Komponenten und Motion-Bausteine wiederverwenden.
- Bei Aenderungen an Tastatur, Fokus, Hilfe oder Command Palette die Hooks in `src/app/` und Barrierefreiheit mitdenken.
- Bei Audio-/Musik-Aenderungen lokale Fallbacks, Provider-Ausfallpfade und `VITE_JAMENDO_CLIENT_ID` aus `.env.example` beachten.
- Bei Zufallsbild-Features Provider-Ausfaelle und CORS-/Lizenz-/Attributionsdaten defensiv behandeln. Externe Bildquellen ohne Browser-CORS duerfen nur ueber den eng erlaubten lokalen `/api/image-proxy`-Pfad eingebunden werden. Optionale Zufallsbild-Provider mit Frontend-Keys muessen in `.env.example` dokumentiert werden.
- Bei Galerie-KI-Tagging und Spielstand-Titeln `GEMINI_API_KEY` serverseitig halten, grosse Bilder nicht ungeprueft senden und Fehler/fehlende Keys als nicht-blockierende KI-Metadaten behandeln. Manuelle Tags und `rejectedAiTags` muessen bei erneuter KI-Analyse erhalten bleiben. Bildstimmungs-Themes laufen lokal im Browser und duerfen keine Gemini-Anfrage ausloesen.
- Nach Projektstruktur-, Workflow-, Befehls-, Persistenz- oder Architektur-Aenderungen diese `AGENTS.md` immer pruefen und bei Bedarf im selben Arbeitsgang aktualisieren.
- Nach Aenderungen an Funktionsumfang, Setup, Befehlen, Datenhaltung, API, Projektstruktur oder Verifikation auch `README.md` immer pruefen und bei Bedarf im selben Arbeitsgang aktualisieren.
- Nach jeder Aenderung dem Nutzer kurz erklaeren, wie diese Aenderungen getestet werden koennen.
- Vor groesseren, riskanteren oder laenger laufenden Aenderungen den Nutzer fragen, ob dafuer ein neuer Git-Branch erstellt werden soll; bei kleinen, klar begrenzten Doku- oder Bugfix-Aenderungen ist ein Branch nicht noetig.
- Bevorzuge kleine, lokale Fixes statt breiter Refactors.
- Nach abgeschlossenen Codeaenderungen den Nutzer fragen, ob die Aenderungen nach GitHub gepusht werden sollen; wenn der Nutzer bereits ausdruecklich Push/Upload verlangt hat, committen und pushen.

## Befehle
- Installieren: `npm install`
- Dev-Server: `npm run dev`
- Build-Check: `npm run build`
- Lint: `npm run lint`
- Smoke-Test: `npm run test:smoke`
- Alle Vitest-Tests: `npm exec vitest run`
- Einzelne Vitest-Datei: `npm exec vitest run src/test/<datei>.test.ts`
- Preview: `npm run preview`
- Audio-Assets generieren: `npm run generate:audio`

## Verifikation
- Middleware mit `npm run check:api` und `npm run test:api` prüfen. `npm run test:win` nutzt einen temporären Vite-Datenordner. `npm run test:screens` prüft nach dem Build drei Ansichten mit synthetischen Daten. Beide Browsertests verwenden Playwright mit lokalem Edge.
- Nach relevanten Codeaenderungen mindestens `npm run build` ausfuehren.
- Bei Aenderungen an TypeScript- oder React-Code nach Moeglichkeit auch `npm run lint` ausfuehren.
- Bei Aenderungen an Save-/Stats-Logik pruefen, ob Erstellen, Laden, Aktualisieren und Loeschen von Spielstaenden weiter funktioniert.
- Bei Aenderungen an Galerie, Sammlungen oder Backups pruefen, ob Export, lokales Backup-Erstellen, Import, Loeschen und Wiederherstellen weiter funktionieren.
- Bei Aenderungen an Solver oder Rendering auf offensichtliche Laufzeitprobleme in Start-, Upload-, Crop- und Puzzle-Ansicht achten.
- Bei Aenderungen an Tastatur-/Fokuslogik mindestens `npm run test:smoke` ausfuehren.
- Bei Aenderungen an `src/screens/upload/galleryReplayActions.ts`, `UploadGalleryDisplayUtils.ts` oder Run-Vergleichen die passenden Vitest-Dateien unter `src/test/` ausfuehren.
- Bei API- oder Persistenz-Aenderungen nach Moeglichkeit einen kurzen manuellen Lauf im Dev-Server machen, weil `localApi.ts` als Vite-Middleware arbeitet.

## Hinweise fuer sichere Aenderungen
- Canvas- und Solver-Code ist zustandsabhaengig; dort keine stillen Strukturbrueche an `PuzzleState`, `Tile` oder Worker-Nachrichten einfuehren.
- Autosave, Recovery und Last-Session greifen ineinander; vor Aenderungen die Snapshots in `src/app/recoverySession.ts`, `lastSession.ts` und `cropDraftSession.ts` pruefen.
- Persistierte Daten muessen rueckwaertskompatibel behandelt werden, wenn bestehende Dateien in `spielstaende/` und `backups/` weiter lesbar bleiben sollen. Das gilt auch fuer den Tag-Kategorie-Cache `__tag_category_cache.json` und eigene Kategorien in `__custom_tag_categories.json`.
- Neue reguläre Partien erhalten feste Medaillenziele pro Motiv, Raster, Zuschnitt und Startbrett. `medalRulesVersion: 2` unterscheidet sie von älteren Qualifikations- und Vorlagenläufen.
- Bronze gibt es für einen Abschluss ohne Spielhilfen, Silber bei einem Ziel, Gold bei beiden und Diamant bei beiden plus mindestens 15 % Verbesserung bei Zeit oder Zügen. Grenzen sind einschließlich. Die Diamant-Zugroute entfällt unter der bekannten Mindestzugzahl.
- Neue Medaillenläufe speichern Zielwerte und Zuschnitt im Spielstand und die festen Ziele als `estimatedChallengeTarget` im Galerieeintrag. Spielhilfen werden angeboten. Ihre Nutzung zählt als Übung ohne Medaille. Ein expliziter Übungsstart erhält kein Medaillenziel.
- Galerieserien führen getrennte Bestwerte für Zeit und Züge aus Läufen ohne Spielhilfen am selben Startbrett. Frühere Medaillen werden nicht neu bewertet. Bereits laufende ältere Partien behalten ihre Zielregeln, und alte Galerieläufe bleiben wiederholbar.
- Die Übersicht in `GalleryStartStateRuns.tsx` beginnt mit allen Läufen des Motivs und lässt sich auf ein Startbrett begrenzen. Aktuelle Gold- und Diamantziele beziehen sich auf das gezeigte Brett. Ergebnis und Regelwerk sind unabhängige Filter. Die Zuordnung und getrennten Rekorde stehen in `galleryRunSelection.ts`. Der Übungsstatus eines begonnenen Medaillenlaufs folgt den gespeicherten Hilfsmetriken. Der kurze Hinweis erscheint beim erstmaligen Wechsel während der Partie.
- Sammlungen referenzieren Galerie-Eintraege ueber IDs; beim Laden fehlende Galerie-Referenzen defensiv ausfiltern statt die UI zu blockieren.
- Wenn neue Features neue Felder in Save- oder Stats-Dateien brauchen, defensiv parsen und sinnvolle Defaults vorsehen.
- Geisterbild- und Heatmap-Nutzungsfelder (`ghostUsageCount`, `ghostUsageDurationMs`, `ghostUsageByMode`, `heatmapUsageCount`, `heatmapUsageDurationMs`, `heatmapUsageByMode`) werden als separate Laufmetriken behandelt und zaehlen zugleich als Hilfe fuer Clean-/Hint-/Auto-Assistance-Auswertungen sowie alle Challenge-Medaillen. Assistierte Challenge-Abschluesse bleiben medaillenlos und werden als verwandte Startzustandslaeufe gefuehrt.
- Externe Provider duerfen die App nicht blockieren; bei Netzwerk-/API-Fehlern muss ein nutzbarer Fallback oder eine klare Fehlermeldung erhalten bleiben.
- `localApi.ts` ist gross und traegt mehrere Verantwortungen; neue Endpunkte moeglichst nahe an den bestehenden Handlern und Validierungsfunktionen ergaenzen.
