# Schiebepuzzle · Die 43 Änderungen prüfen

Für einen Rundgang mit eigenen Testdaten zuerst unter **Einstellungen** ein neues lokales Profil anlegen. Beim Profilwechsel lädt die App neu. Für die automatisierten Prüfungen sind keine eigenen Spielstände nötig.

## Speichern und Wiederherstellen

| Nr. | Funktion | So lässt sie sich prüfen |
|---|---|---|
| 01 | Import in einen separaten Ordner | `npm run test:api` unterbricht einen Austausch vor der Freigabe und prüft den alten Bestand. Nach einem erfolgreichen Import bleibt die vorige Generation als Ordner erhalten. |
| 02 | Ausstehende Siege | Bei einem Speicherfehler im Gewinnfenster **Erneut sichern** wählen. Beim nächsten Start prüft die App auch die Warteschlange in IndexedDB. |
| 03 | Schutz vor beschädigten Dateien | Der API-Test versucht eine unlesbare Statistik zu aktualisieren und vergleicht anschließend den Dateiinhalt. |
| 04 | Gemeinsame Abschluss-ID | Der API-Test sendet identische Abschlüsse zweimal. `npm run test:win` prüft die ID eines im Browser erspielten Sieges. |
| 05 | Gemeinsame Spielstandsversion | Der API-Test simuliert eine abweichende Versionskennung zwischen Metadaten und Fortschritt. |
| 06 | Belegung und Archivierung | Bei 28 Partien die Platzanzeige prüfen. Bei 30 muss die App vor dem Ersetzen eine ungeschützte Partie nennen und ein Backup anlegen. |

## Bedienung, Übersicht und Technik

| Nr. | Funktion | So lässt sie sich prüfen |
|---|---|---|
| 07 | Kleine Startübersicht | In der Netzwerkanzeige die Galerieantwort mit `overview=1` prüfen. Originale lädt die App später mit der vollständigen Galerie. |
| 08 | Medaillenprognose | Auf dem Brett die Zeile **Aktuell erreichbar** öffnen und mit dem Goldziel vergleichen. |
| 09 | Rückfrage vor einer Hilfe | In einer neuen Medaillenpartie den Hinweis abbrechen, danach bestätigen. Der Lauf wechselt erst mit Einsatz der Hilfe zur Übung. |
| 10 | Suche abbrechen | In der Bildauswahl eine Anfrage abbrechen. Der Text bleibt erhalten. Bereits gestartete Provideranfragen können weiterlaufen. |
| 11 | Beschriftung der Bildsuche | Das Suchfeld leeren und anschließend Text eintragen. Der Button wechselt von **Zufallsbild laden** zu **Bild suchen**. |
| 12 | Lokale Fotoverarbeitung | Im lokalen Modus sind die drei externen Bildanalysen gesperrt. `playerFeatures.test.tsx` prüft die Sperre vor dem Netzwerkaufruf. |
| 13 | Entwicklung | In der Bilanz eine Stufe mit weniger als zehn Läufen auswählen. Bei ausreichenden Daten wird eine andere Stufe angeboten. |
| 14 | Zugzählung | In den Laufdetails und der CSV Zusatzaktionen, Rücknahmen und Wiederholungen getrennt prüfen. |
| 15 | Diagrammfilter | Stufe und Zeitraum wählen, **Auswahl für Diagramme übernehmen** anklicken und den Filter im Diagramm wieder entfernen. |
| 16 | Direkte Wiederholung | Im Laufvergleich die Details öffnen oder dasselbe Startbrett üben. Ohne gespeichertes Brett entfallen die Spielaktionen. |
| 17 | Begriffe | Laufarten und Hilfen in Bilanz, Gewinnfenster und Export vergleichen. Alte Läufe ohne Profil bleiben gesondert sichtbar. |
| 18 | Erster Einstieg | Vor dem ersten Sieg erscheint das Probepuzzle im Fortschrittsbereich. |
| 19 | Letztes Brett | Nach einer gespeicherten Partie die Startseite aufrufen und unter Einstellungen die Vorschau verdecken. |
| 20 | Wischen und Ziehen | Eine Nachbarkachel zum Leerfeld ziehen. Auch Klicks und Pfeiltasten funktionieren. |
| 21 | Kachelprüfung | Im Zuschnitt **Prüfen** anklicken. Die lokale Schätzung basiert auf Farbunterschieden und Konturen, eine Freigabe ist nicht erforderlich. |
| 22 | Spielstandsverwaltung | Einen Titel vergeben, anheften und nach Titel oder Raster suchen. Die KI darf eigene Titel nicht überschreiben. |
| 23 | Mehrfachauswahl | In der Galerie mehrere Motive über Seiten hinweg markieren und einen Tag oder eine Sammlung zuweisen. |
| 24 | Bildqualität | Die Rekordkarte nutzt nach Möglichkeit den gespielten Zuschnitt aus dem Original. Fehlt es, bleibt die beste verfügbare Vorschau. |
| 25 | Importvorschau | In **Wiederherstellen** ein Backup prüfen. Die Bestätigung zeigt den aktuellen Stand, importierbare Zahlen und übersprungene Spielstände. |
| 26 | Einstellungen | Schrift, Kontrast, Bewegung und Farben wechseln. F8 bleibt verfügbar. |
| 27 | Brettbeschreibung | Die Textausgabe einschalten. Die Koordinaten nennen Reihe und Spalte, in der Pause bleibt das Brett verborgen. |
| 28 | Lokale API | `npm run check:api` und `npm run test:api` ausführen. |
| 29 | Bildschirmprüfung | Nach dem Build `npm run test:screens` mit installiertem Edge ausführen. 64, 320 und 960 Pixel breite Bildquellen simulieren die drei Qualitätsstufen. |
| 30 | Kleinere Module | Dateiaustausch steht in `server/storage.ts`, CSV in `historyCsv.ts`, Diagrammdaten in `runChartData.ts`. Die API behält ihre bisherigen Pfade. |
| 31 | Messwerte | In `output/browser-check/metrics.json` stehen Start, Galerie, Motivwechsel und Spielstart in Millisekunden sowie der JavaScript-Heap in MiB. Die Messung verwendet zwölf wiederkehrende Motive und simulierte API-Antworten. |

## Neue Spielmöglichkeiten

| Nr. | Funktion | So lässt sie sich prüfen |
|---|---|---|
| 32 | Training | Im Probepuzzle eine Stelle merken und zurückspringen. Eine pausierte Übung bietet ein separates Zahlenbrett mit der aktuellen Stellung. |
| 33 | Wiedergabe | Aufzeichnung vor dem Spielen einschalten. Nach einem Sieg in den Laufdetails unter Vergleich die Zeitleiste und Einzelschritte ausprobieren. Die Aufzeichnung bleibt in diesem Browser. |
| 34 | Tagespuzzle | Unter **Meine Ziele** die Tagesaufgabe aufrufen. Das gespeicherte Brett bleibt bei einem Neustart am selben Tag gleich. |
| 35 | Sammlungsrunde | Eine Sammlung und ein Raster wählen. Nach einem Sieg unter **Meine Ziele** mit der nächsten Aufgabe fortfahren. Fünf zufällige Motive benötigen fünf passende Vorlagen. |
| 36 | Automatische Sammlung | Einen Tag als Regel speichern. Die Liste enthält passende Motive ohne Gold oder Diamant. |
| 37 | Nächster Versuch | Bei einem einzelnen verfehlten Goldziel zeigt der Wiederholungsbutton die fehlenden Sekunden oder Züge. Nach einer unterstützten Medaillenpartie empfiehlt er einen Versuch ohne Hilfen. |
| 38 | Wochenziel | Wochenziel und Raster wählen. Die Startseite zeigt den Fortschritt von Montag bis Sonntag. |
| 39 | Bildverlauf | Speicherung aktivieren. Suchbegriffe werden übernommen, Prompts nur auf ausdrücklichen Wunsch. Die Liste lässt sich löschen. |
| 40 | Tonprofile | Eigene Auswahl merken, zu **Ruhig** wechseln und die eigene Auswahl wieder laden. Die Musikansicht nennt die Quelle und Hinweise zur Ersatzmusik. |
| 41 | Einführung | Über F1 das Probepuzzle öffnen. Das Training beeinflusst die Statistik nicht. |
| 42 | Einstellungen sichern | Mitsichern aktivieren. Beim Import die Übernahme der Einstellungen getrennt wählen. Schlüssel und Sitzungen sind ausgeschlossen. |
| 43 | Spielerprofile | Zwischen zwei Profilen wechseln und getrennte Spielstände, Statistik, Galerie, Sammlungen und Sicherungen prüfen. Die Trennung dient der Organisation auf einem Gerät. |
