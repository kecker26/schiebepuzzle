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
- `src/App.tsx`: zentraler App-Flow, Lazy-Loading der Screens, Session-Handling, Autosave, Recovery, Save-/Stats-/Gallery-Refresh und Screen-Wechsel.
- `src/app/`: app-weite Hooks und Hilfen fuer Command Palette, Hilfesystem, Recovery, Last-Session, Crop-Drafts, Fokus- und Tastatursteuerung.
- `src/components/GlobalHelpOverlay.tsx` und `CommandPalette.tsx` teilen sich `src/styles/components/quick-dialog.css`. F1 zeigt ein Thema aus `helpRegistry.ts`, F8 trennt Aktionen und Musikstile im responsiven Raster. Die Suche umfasst jeweils auch die ausgeblendeten Themen oder Gruppen.
- `src/screens/StartScreen.tsx`: Einstieg, Schnellaktionen und Fortsetzen der letzten Sitzung. Das Panorama liegt in `src/assets/start-panorama.webp`, das Layout in `src/styles/screens/start.css`.
- `src/screens/UploadScreen.tsx` und `src/screens/upload/`: Upload-Dashboard, gespeicherte Spiele, Statistik, Galerie, Sammlungen, Backup-Import/-Export und Workspace-Fenster. Die Bildauswahl nutzt die gemeinsame Kopfzeile aus `src/styles/screens/start.css`, das Raster in `src/styles/screens/upload-selection.css` und die drei lokalen Kartenmotive `src/assets/selection-*.webp`.
- `src/screens/upload/UploadBackupBrowserDialog.tsx` und `src/styles/screens/upload-backups.css` zeigen „Sichern“ und „Wiederherstellen“. Die Kartenauswahl öffnet erst über „prüfen“ die Importbestätigung. Vor dem Löschen wird die Datei im Dialog bestätigt.
- `src/screens/upload/UploadSavedGamesPanel.tsx` und `src/styles/screens/upload-saves.css` zeigen bis zu fünf Spielstände je Seite und die Vorschau der ausgewählten Partie. Die globale Aktionsleiste wird im geöffneten Spielstandsfenster über ein Portal innerhalb des Dialogs eingebunden.
- `src/app/useSaveTitles.ts` koordiniert automatische und manuelle Titelanfragen für Spielstände. Die Sammelaktion berücksichtigt alle Seiten. Bei Gemini als Hauptanbieter aktiviert nur `LLM_FALLBACK_PROVIDER=openrouter` mit `LLM_API_KEY` den Wechsel zu OpenRouter bei vorübergehenden Fehlern. Die KI-Metadaten nennen den tatsächlich antwortenden Anbieter. Der Titelstatus und bei älteren Spielständen das genaue Standardnamensformat bestimmen, welche Titel fehlen.
- Die große Spielstandsvorschau lädt nur für die gewählte Partie das gespeicherte `croppedImage` über `GET /api/saves/:saveId/preview`. Das kleine `previewImage` bleibt für Liste und Fehlerfall erhalten. `src/components/RecoveryResumeDialog.tsx` nutzt dieselbe Vorschau mit Rückfall auf `previewImage`. Die Entscheidung über die Wiederaufnahme bleibt in `src/App.tsx`.
- `src/screens/upload/UploadStatsOverview.tsx`: Stufenvergleich und letzter Lauf. `UploadStatsVisualReport.tsx` verwaltet die Auswahl, die weiteren Auswertungen und die Navigation. `src/styles/screens/upload-stats.css` hält die Navigation sichtbar und begrenzt das Scrollen auf die aktuelle Auswertung.
- `src/screens/upload/UploadStatsMedals.tsx` zeigt die Medaillen-Aufstiege mit Motivliste und Serienvergleich. `UploadMedalStatsUtils.ts` gruppiert die Galerieeinträge und liefert die Bilder und Vergleichswerte.
- Unter „Rohdaten & Details“ teilen sich `UploadStatsDifficultyTable.tsx`, `UploadStatsHistorySection.tsx` und `UploadStatsComparisonMatrix.tsx` die kompakte Kopfzeile aus `UploadStatsSection.tsx`. Die Exportaktionen bleiben in `UploadStatsVisualReport.tsx`. Nur der Datenbereich `.raw-scroll` scrollt.
- `src/screens/upload/UploadGalleryPanel.tsx` steuert Auswahl und Filter der Galerie. `GalleryGrid.tsx` und `src/styles/screens/gallery-grid.css` zeigen die Tag-Suche, Seitenauswahl und das Motivraster. `GalleryMotifTagsDialog.tsx` bearbeitet die Tags eines einzelnen Motivs über alle zugehörigen Läufe. `UploadGalleryCard.tsx` zeigt das ausgewählte Originalbild mit Vorschau als Ersatz sowie Motivinfos und Aktionen. Die Galerie verwendet die gemeinsame Kopfzeile und `src/styles/screens/upload-gallery.css`.
- `src/screens/upload/UploadGalleryTagManagerDialog.tsx` und `src/styles/screens/gallery-tags.css` zeigen Kategorien, Tag-Liste und Motivvorschau. Die Checkboxen steuern den UND-Filter unabhängig vom angezeigten Tag. Neue Kategorien werden direkt beim angezeigten Tag angelegt und diesem zugeordnet.
- `src/screens/upload/UploadGalleryDetailDialog.tsx` zeigt die Laufdetails für Galerie, Statistik und Sammlungen. `galleryRunSelection.ts` ordnet der gewählten Serie die erlaubten Starts zu. `GalleryRunComparison.tsx` vergleicht Zeit und Netto-Züge desselben Laufs. Die feste Aktionsleiste und das Dialoglayout stehen in `src/styles/screens/upload-run-details.css`.
- `src/screens/upload/UploadCollectionPickerDialog.tsx` zeigt die Sammlungsauswahl in Galerie und Statistik. `UploadCollectionDisplayUtils.ts` liefert die Vorschauen und Motive je Sammlung. Das Raster und die Aktionsleiste stehen in `src/styles/screens/upload-collection-picker.css`.
- `src/screens/upload/UploadCollectionsPanel.tsx` zeigt die Sammlungsliste, sechs Motive pro Seite und die festen Aktionen für das ausgewählte Motiv. `UploadWorkspaceSideNav.tsx` stellt die gemeinsame Bereichsnavigation bereit. Das Layout steht in `src/styles/screens/upload-collections.css`.
- `src/screens/CropScreen.tsx`: Zuschnitt, Transform und Puzzle-Konfiguration. Die Panorama-Vorschau in `src/styles/screens/crop.css` verwendet dieselben Ausschnittmaße wie der Export in `src/services/CropService.ts`. Die gemeinsame Kopfzeile von Start, Bildauswahl, Spielständen und Zuschnitt liegt in `src/components/StartScreenBrand.tsx`.
- `src/screens/PuzzleScreen.tsx` und `src/screens/puzzle/`: Spielansicht, Panels, Kontextmenü, Tastaturkürzel und Solver-Worker-Hooks. Das responsive Raster und die zugehörige Kopfzeile stehen in `src/styles/screens/puzzle-layout.css`, die Basisstile in `src/styles/screens/puzzle.css`.
- `src/components/`: wiederverwendbare UI wie `CommandPalette`, `GlobalHelpOverlay`, `WinDialog`, `ThemeSwitcher`, Toasts, Recovery-Dialog und Icon-Komponenten.
- `src/components/WinDialog.tsx` und `src/styles/components/windialog.css` zeigen das gelöste Motiv, den Zielvergleich, den aufklappbaren Stufenvergleich und die feste Aktionsleiste. Die Medaillenziele stammen aus `src/utils/galleryChallenge.ts`.
- `src/components/CompactContextMenu.tsx` verteilt Befehlsgruppen auf bis zu zwei Spalten. `src/styles/components/context-menu.css` regelt den Wechsel zur einspaltigen Ansicht. Bestätigungen und Rückmeldungen verwenden `confirm-window.css` und `feedback.css` im gleichen Stilordner.
- `src/contexts/ThemeContext.tsx`: Theme-Zustand inklusive aktivierbarem Emotion-Theme.
- `src/motion/`: gemeinsame Motion-Komponenten, Varianten, Tokens und Dialog-A11y-Hooks.
- `src/services/PuzzleEngine.ts`: Kernlogik fuer Board, Moves, Shuffle, Heuristiken und Hinweise.
- `src/services/PuzzleStateService.ts`: Persistierbare Puzzle-Fortschritte, Move-/Redo-History und Run-Metriken.
- `src/services/PuzzleRenderer.ts`: Canvas-Rendering und visuelle Hervorhebungen.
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
- `localApi.ts`: lokale Dateipersistenz und API-Routen fuer Saves, Stats, Galerie, Sammlungen, Backup, Clipboard und Musik.
- `src/types/index.ts`: zentrale Typdefinitionen.
- `src/utils/`: Hilfslogik fuer Puzzle-Schwierigkeit, Run-Vergleich und Context-Window.
- `src/utils/galleryChallenge.ts`: zentrale Medaillenregeln, Medaillen-Rangfolge und Challenge-Formatierung.
- `src/utils/puzzleEstimates.ts`: heuristische Soft-Ziele fuer Motiv, Raster, Crop und Startboard inklusive persoenlicher Median-Anpassung.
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
- Ziel-Laeufe sind in vier Arten getrennt: Soft-Ziel als geschaetzter Vergleich im normalen Spiel, Qualifikationslauf gegen eine Schaetzung, echte Vorlage als erster erfolgreicher cleaner Referenzlauf und Medaillenlauf gegen eine echte Vorlage.
- Soft-Ziele entstehen nur fuer Motiv + Raster + Crop/Full + Startboard ohne bestehende echte oder geschaetzte Serie; passende fruehere cleane Laeufe, die Zeit und Zuege der Schaetzung strikt unterbieten, zaehlen dabei als vorhandene synthetische Serie. Sie verwenden feste synthetische Rasterziele ohne Startbrett-Heuristikanpassung, koennen sich nach ausreichend cleanen Laeufen ueber den persoenlichen Median anpassen, werden erst beim Abschluss als `estimatedChallengeTarget` gespeichert, autosaven normal und duerfen Hilfen nutzen. Eine echte Vorlage entsteht aus Soft- oder Qualifikationslaeufen nur, wenn Zeit und Zuege strikt unterboten werden.
- Qualifikations- und Medaillenlaeufe mit aktivem `challengeMode` `qualification` oder `medal` werden nicht als fortsetzbare Spielstaende autosaved. Beim Abbruch muss ein eventuell bereits vorhandener aelterer Challenge-Spielstand geloescht werden; Galerie-Laeufe speichern weiterhin optional `challengeTargetId`, aber `challengeMedal` bleibt echten Medaillenlaeufen vorbehalten.
- Aktive Qualifikations- und Medaillenlaeufe sperren im Puzzle-Screen alle Spielhilfen inklusive Vorschau-Umschaltung und Zugverlauf; Zielbild und strategischer Fokus rechts bleiben verfuegbar. Buttons, Tastaturkuerzel, Kontextmenue und Handler muessen dieselbe Sperre beachten.
- Challenge-Medaillen sind exklusiv gestaffelt: Bronze verbessert genau ein Ziel, Silber beide Ziele strikt, Gold beide Ziele um mindestens 20 Prozent und Diamant beide Ziele um mindestens 40 Prozent. Gold und Diamant gelten nur als verfuegbar, wenn die gerundeten Zugziele weiterhin mindestens 1 Zug erlauben; Solver-Optimalitaet ist keine Diamant-Bedingung mehr. Bestehende gespeicherte Medaillen werden nicht rueckwirkend neu bewertet.
- Challenge-Startzustand-Serienkarten im Galerie-Detail sind ueber `AnimatedCollapse` einzeln einklappbar und fassen alle Laeufe mit identischem gespeicherten Startbrett zusammen. Die Karte trennt geschaetzte Vorphase im Bereich "Vor dem echten Ziel", echte Vorlage, Medaillenlaeufe nach Bestwert, chronologische Medaillen-Entwicklung und weitere nicht gewertete Laeufe mit kurzem Rollenkommentar.
- Neue Medaillen-Vorlagen duerfen nur aus cleanen Galerie-Laeufen mit Detailprofil entstehen; assistierte Startzustaende bleiben als Replay/Uebung moeglich, duerfen aber kein `challengeTarget` setzen.
- Neue und zuordenbare Laeufe mit gleichem gespeicherten Startbrett werden im Galerie-Detail der passenden synthetischen oder echten Challenge-Serie als verwandte Startzustandslaeufe zugeordnet, bleiben ausserhalb der Medaillenwertung und teilen dort einen gemeinsamen Uebungsstart. Gemeinsame Uebungsstarts duerfen kein `challengeTarget` setzen. Neutrale Startzustand-Serien sind nur noch ein Legacy-Fallback fuer alte oder inkonsistente Laeufe ohne Zielserienbezug; dort besitzt jede Serie genau eine Startbrett-Vorschau und kompakte Laufzeilen.
- Sammlungen referenzieren Galerie-Eintraege ueber IDs; beim Laden fehlende Galerie-Referenzen defensiv ausfiltern statt die UI zu blockieren.
- Wenn neue Features neue Felder in Save- oder Stats-Dateien brauchen, defensiv parsen und sinnvolle Defaults vorsehen.
- Geisterbild- und Heatmap-Nutzungsfelder (`ghostUsageCount`, `ghostUsageDurationMs`, `ghostUsageByMode`, `heatmapUsageCount`, `heatmapUsageDurationMs`, `heatmapUsageByMode`) werden als separate Laufmetriken behandelt und zaehlen zugleich als Hilfe fuer Clean-/Hint-/Auto-Assistance-Auswertungen sowie alle Challenge-Medaillen. Assistierte Challenge-Abschluesse bleiben medaillenlos und werden als verwandte Startzustandslaeufe gefuehrt.
- Externe Provider duerfen die App nicht blockieren; bei Netzwerk-/API-Fehlern muss ein nutzbarer Fallback oder eine klare Fehlermeldung erhalten bleiben.
- `localApi.ts` ist gross und traegt mehrere Verantwortungen; neue Endpunkte moeglichst nahe an den bestehenden Handlern und Validierungsfunktionen ergaenzen.
