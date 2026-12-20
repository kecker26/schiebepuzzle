# Galerie · Variante 2 mit Tag-Suche und Motivraster

## Visueller Vergleich

- [Gewählter Entwurf](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-60cf6676-b805-44cd-942b-a4b2a1aafd07.png) und [Anwendung](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/proof1790.jpg) bei 1790 × 879 Pixeln im Dunkelmodus. Chromium, Pixelfaktor 1, Tag „Berg“, 36 Treffer auf drei Seiten. [Gesamtvergleich](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/grid-compare.jpg) und [Motivraster](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/grid-table.jpg) zeigen oben den Entwurf und unten die Anwendung.
- Die Testmotive und Medaillenzahlen weichen vom Entwurf ab. Bei ausgewähltem Tag zeigt „Passende Tags“ die kombinierbaren Tags. Die zusätzliche Zeile unter der Auswahl erhält den Motivzähler, den Galerieüberblick und das Löschen der Galerie. Das Symbol neben der Seitenauswahl öffnet die große Vorschau.

## Befunde und Nachprüfung

- P1 · Bei kleinen Fensterhöhen kollidierte der Medaillenfortschritt mit den Aktionen. Jetzt hat die Leiste eigene Zeilen. [360 × 560](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/proof360x560.jpg). Im [flachen Querformat](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/proof480.jpg) bleibt Platz für sechs Kacheln in einer Reihe. Die Auswahl folgt dem Motiv beim Wechsel der Fenstergröße.
- P2 · In der ersten Fassung verdrängte die Tag-Spalte bei 720 × 450 das Motivraster. Die Breite ist begrenzt. [Nachprüfung](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/proof720.jpg). Auf schmalen Geräten wird daraus eine horizontale Tag-Liste. Lange Tag- und Motivinformationen sind separat scrollbar.
- Playwright mit 240 Testmotiven und 618 Läufen. Das Raster wurde in Chromium und Firefox bei je 39 Größen geprüft, die Einzelvorschau zusätzlich in Chromium. Geprüft wurden Seitenwechsel, Direktsprung zu Seite 19, Tag-Suche, UND-Filter, Tab und Pfeiltasten, Pos1 und Ende, Laufdetails, Sammeln sowie [Hellmodus](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/grid-light.jpg).
- Der erste Versuch mit wiederholten großen eingebetteten Bilddaten wurde nach einem Stillstand abgebrochen. Die erfolgreichen Tests verwendeten lokale Bildadressen oder verkleinerte eingebettete Bilder. Sie prüfen Bedienung und Layout. Die Ladezeit einer echten Galerie mit 240 hochauflösenden Originalen bleibt offen.
- Lokale API separat mit isolierten Daten auf Galerie, Sammlungen, Export, Backup, Löschung, Import und Wiederherstellung geprüft. Lint und Build erfolgreich, 123 Smoke-Tests und insgesamt 265 Vitest-Tests bestanden. Die Vite-Warnung zur Größe des Pakets mit Drittbibliotheken bleibt bestehen.

final result: passed

# Sammlungsverwaltung · Variante 1

## Visueller Vergleich

- [Gewählter Entwurf](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-841473a1-887c-45b2-bac2-2afaf6042ea2.png) und [Chromium mit Testdaten](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album1672.jpg) bei 1672 × 941, Pixelfaktor 1, Dunkelmodus. [Gesamtvergleich](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album-compare.jpg) und [Motivraster](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album-table.jpg) zeigen oben den Entwurf und darunter die Umsetzung.
- Links stehen die Sammlungen, rechts sechs Motive, unten der Seitenwechsel und die Aktionen für das markierte Bild. Die Kopfzeile zeigt zusätzlich die bisherige Gesamtzahl der Bildzuordnungen. Stufen und Zeitangaben stammen aus den jeweiligen Läufen. Das Titelbild von „Natur“ unterscheidet sich aufgrund der Testdaten. Die Bildstimmung beeinflusst die Hintergrundfarbe.
- P1 · Eine lange Überschrift verbreiterte auf kleinen Geräten das Raster. Die Breite wird nun durch die Spalte begrenzt. [Nachprüfung mit langem Namen und vierstelliger Zugzahl](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album-busy320.jpg). Vollständiger Name über den Hinweis und „Bearbeiten“, lange Notizen bleiben separat scrollbar.
- P2 · Die Farbpalette überdeckte anfangs das Datum. Sie wird jetzt bei Fokus oder Mauszeiger oben eingeblendet. In sehr flachen Fenstern liegen [sechs Vorschaubilder nebeneinander](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album480.jpg). Die Werte des ausgewählten Bildes bleiben unten sichtbar.

## Prüfungen

- Playwright mit simulierten API-Antworten in Chromium und Firefox bei jeweils 38 verschiedenen Fenstergrößen. Alle sechs Kacheln und Hauptaktionen lagen im Fenster. Zusätzliche Prüfung mit langem Namen und langer Notiz in Chromium. [Desktop](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album1280.jpg), [Hochformat](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album390.jpg), [Hellmodus](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album-light.jpg), [leere Übersicht](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/album-empty.jpg).
- Geprüft wurden Pfeiltasten, Auswahl, Seitenwechsel, Laufdetails, Wechsel der Sammlung, Bearbeiten, Entfernen und Löschen. Separater Test der lokalen API mit isolierten Daten einschließlich Backup, Export, Import und Wiederherstellung.
- Lint, Build und alle 264 Tests bestanden, davon 122 Smoke-Tests. Die bekannte Vite-Warnung zur Größe des Pakets mit Drittbibliotheken besteht weiter.

final result: passed

# Nachprüfung der Galerie · Medaillenfortschritt

- Bei 1920 × 944 mit „Normal 4×4“, Gold und den sechs Tags aus dem gemeldeten Fall wurden die Symbole unterhalb der zweiten Tag-Zeile abgeschnitten. Die frühere Korrektur bei 1280 × 720 deckte diesen Fall nicht ab. [Vorher](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/progress-progress-before-1920x944.jpg) und [nachher](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals-six-1920x944.jpg) mit isolierten Testdaten.
- Die vier Stufen haben jetzt einen festen Platz über den Aktionen. Die verfügbare Höhe der rechten Spalte bestimmt, ob Beschriftung und Symbole nebeneinander oder untereinander stehen. Bei [langen Tag-Listen](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals-long-1920x944.jpg) und in [sehr kleinen Fenstern](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals-six-480x320.jpg) können die Motivinformationen separat gescrollt werden.
- Chromium und Firefox mit je 40 Fenstergrößen geprüft, zusätzlich in Chromium 40 Größen mit 24 Tags und Sammlungsvorschlägen. Sichtbarkeit der vier Stufen und Erreichbarkeit der Aktionen am Anfang und Ende des Scrollbereichs kontrolliert. In Firefox bei 360 × 640 zunächst während des Größenwechsels gemessen. Mit 400 ms Wartezeit nach dem Wechsel bestand der vollständige Durchlauf. [Hochformat in Firefox](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/ff-medals-six-360x640.jpg).
- Der Tastaturtest prüft zusätzlich, dass die benannte Medaillengrafik außerhalb der scrollbaren Motivinformationen liegt. Build, Lint und alle 263 Tests bestanden. Vite meldet weiterhin die Größe des Pakets mit Drittbibliotheken.

final result: passed

# Design QA für „Zu Sammlung hinzufügen“ · Variante 3

## Referenz und Aufnahme

- [Gewählter Entwurf](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-825b5fcf-ffef-4e54-b86c-ab22e342d6b4.png) und [Umsetzung](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker1622.jpg) bei 1622 × 969 Pixeln im Dunkelmodus, Chromium mit Pixelfaktor 1.
- [Gesamter Dialog](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-compare.jpg) und [Kacheln](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-tiles.jpg) zeigen oben den Entwurf und unten die Anwendung. Die Anwendung zeigt Vorschaubilder der jeweiligen Sammlung. Deshalb hat „Natur“ in den Testdaten ein anderes Bild. Die Beschriftungen sind etwas kräftiger, die Kacheln unten dunkler.

## Befunde und Nachprüfung

- P1 · Bei [1280 × 720](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-source.jpg) verdeckte die Aktionsleiste der Galerie einen Teil des Medaillenfortschritts. Die kompakte Anordnung greift jetzt früher. [Nachprüfung mit zwei Sammlungsvorschlägen](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-parent.jpg).
- P2 · Die rechte Pfeiltaste sprang bei einer gesperrten Nachbarkachel diagonal in die nächste Zeile. Der Fokus überspringt gesperrte Kacheln in derselben Zeile oder Spalte. Im Test gelangte der Fokus von „Favoriten“ über „Am Wasser“ direkt zu „Berge“. Ein älterer Lauf desselben Motivs zählt für „Schon enthalten“.
- Bei [320 × 568](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker320.jpg) stehen zwei Kacheln nebeneinander, im [Querformat](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker568.jpg) drei. [Anlegen](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-create320.jpg) und [Hinzufügen](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker1280.jpg) bleiben ohne Scrollen erreichbar. Lange Namen sind in der Kachel gekürzt und über die vollständige Beschriftung zugänglich.

## Verifikation und Grenzen

- In Chromium und Firefox mit mehreren Sammlungsseiten bei je 33 Fenstergrößen geprüft, in Chromium zusätzlich mit nur einer Seite. Keine Überläufe oder verdeckten Aktionen im Dialog bei diesen Messungen. Die Messung gilt für den geöffneten Dialog.
- P1 · Bei 480 × 320 lagen die Galerieaktionen zunächst außerhalb des Fensters. Die kompakte Querformatansicht beginnt jetzt bei 480 Pixeln Breite. [Nachprüfung mit „Sammeln“ im Fokus](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-short480x320.jpg). „Sammeln“ ließ sich bei sieben Fenstergrößen direkt anklicken. Die weiteren Motivinfos bleiben auf kleinen Bildschirmen innerhalb der Galerie scrollbar.
- Geprüft wurden Tastatur, Auswahl und Hinzufügen mit der richtigen Motiv-ID, Anlegen per Eingabetaste, Escape und [Aufruf aus den Laufdetails im Hellmodus](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-light.jpg). Bei [leerer Liste](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-empty.jpg) erscheint die Namenseingabe direkt. Bei einem [simulierten Speicherfehler](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/picker-error.jpg) bleibt der Entwurf erhalten.
- Die Browserprüfungen liefen mit simulierten API-Antworten. Die lokale API wurde separat mit isolierten Daten auf Hinzufügen, Duplikate, Entfernen, Export, Backup, Löschung, Import und Wiederherstellung einschließlich der Sammlungsreferenzen geprüft.
- Build und Lint erfolgreich, 121 Smoke-Tests und insgesamt 263 Vitest-Tests bestanden. Die Vite-Warnung zur Größe des Pakets mit Drittbibliotheken besteht weiter.

final result: passed

# Design QA für „Vorlage herausfordern“ · Variante 2

## Referenz und Aufnahme

- [Gewählter Entwurf](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-9fcc9f70-e46a-48c8-99d3-315d7b0f7183.png) und [Umsetzung](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm1476x1066.jpg) bei 1476 × 1066 Pixeln im Dunkelmodus. Chromium bei Pixelfaktor 1. Die Testvorlage hat 2:00 Minuten, 80 Netto-Züge und ein 3×3-Startbrett.
- [Gesamter Dialog](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm-compare.jpg) und [Medaillentabelle](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm-table.jpg) zeigen oben den Entwurf und unten die Anwendung. Die Anwendung nutzt die Medaillensymbole der Galerie, die etwas kleiner ausfallen. Sie zeigt die vom Spiel berechneten Höchstwerte für Gold und Diamant. Bronze und Silber unterscheiden sich in der Anzahl der Ziele, die unterboten werden müssen.

## Befunde und Nachprüfung

- P1 · Bei [900 × 540](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm900x540.jpg) und [640 × 560](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm640x560.jpg) benötigte der Inhalt zunächst zusätzlichen Platz. In flachen Fenstern stehen Startbrett und Tabelle jetzt nebeneinander. Nach Anpassung der Schriftgröße an die Fensterhöhe ist auch bei [720 × 320](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm720x320.jpg) der Hinweis unter der Tabelle sichtbar.
- P2 · Die Schrift der Zielwerte benötigte in Firefox bei 1476 × 1066 zwei zusätzliche Pixel. Der vergrößerte Innenabstand beseitigt den Überlauf. Bei [320 × 568](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm320x568.jpg) stehen die Zielwerte unter der Stufe.
- Bei einer [Vorlage mit einem Zug](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/short320x568.jpg) zeigt Bronze nur die Zeitgrenze. Die übrigen Medaillen sind als „Nicht erreichbar“ gekennzeichnet. Bei einer Vorlage ohne Zeitvorsprung und ohne Zugvorsprung kann weiterhin ein Lauf gestartet werden.

## Verifikation und Grenzen

- In Chromium und Firefox mit isolierten Daten bei je 32 Fenstergrößen geprüft. Im Dialog waren alle Aktionen und die aufgeklappten Regeln ohne Scrollen erreichbar. Zusätzlich 32 Prüfungen in Chromium mit „Sehr Schwer“ und nur einem Zug. [Desktop](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm1280x720.jpg), [Hochformat](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm390x844.jpg), [Hellmodus](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm-light.jpg) und [eingeklappte Regeln](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/confirm-folded.jpg).
- Geprüft wurden Anfangsfokus, Auf- und Zuklappen der Regeln, Escape, Rückkehr zum Auslöser, Abbrechen und Challenge-Start bis zur Anzeige des richtigen Ziels mit gesperrten Spielhilfen. Nach einem zu frühen Prüfschritt in Chromium wartete der erneute Durchlauf auf den aktiven Zielmodus und bestand ohne Anwendungsfehler. Der Browserlauf endete vor dem Lösen des Puzzles.
- Build und Lint erfolgreich, 119 Smoke-Tests und insgesamt 261 Vitest-Tests bestanden. Die Vite-Warnung zur Größe des Pakets mit Drittbibliotheken besteht weiter. Die isolierte lokale API bestand Export, Backup, Löschung, Import und Wiederherstellung mit Sammlungsreferenzen.

final result: passed

# Design QA für die Laufdetails · Variante 1

## Referenz und Aufnahme

- [Entwurf](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-4844c59f-8afa-4e7f-afff-a3e169cb9720.png) und [Laufdetails](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run1672.jpg) bei 1672 × 941 Pixeln im Dunkelmodus. Chromium bei Pixelfaktor 1 mit vier Testläufen, einer Vorlage von 2:00 und 80 Netto-Zügen sowie einem Goldlauf von 1:23 und 56 Netto-Zügen.
- [Gesamter Dialog](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run-compare.jpg) und [Vergleichstabelle](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run-content.jpg) zeigen oben den Entwurf und unten die Anwendung. Die Anwendung zeigt das gespeicherte Startbrett und die Farbpalette des Motivs. Das Medaillensymbol ist etwas kleiner. Bei gemischten Ergebnissen zeigt die Zeile „Differenz“ die Abweichungen mit Vorzeichen.

## Befunde und Nachprüfung

- P1 · Bei 320 × 568 verschob die Liste ähnlicher Motive den gesamten Dialog nach rechts. Das begrenzte Raster lässt die Bilder jetzt umbrechen. [Erneute Prüfung](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run-similar320.jpg) mit erreichbaren Aktionen.
- P1 · Bei 640 × 560 musste für die letzte Zeile gescrollt werden. Durch die kompaktere Bildhöhe und Zeilenabstände sind jetzt die Tabelle und alle vier Aktionen sichtbar. Weitere Aufnahmen bei [320 × 568](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run320.jpg), [568 × 320](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run568.jpg) und [1280 × 720](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run1280.jpg).
- P2 · Bei mehreren Serien wurde die zweite Stufenangabe auf kleinen Displays gekürzt. Im geschlossenen Auswahlfeld steht jetzt nur die Seriennummer mit Gesamtzahl. Die Stufe erscheint in der Kopfzeile und in der geöffneten Auswahlliste. [Zweite Serie mit 6×6-Startbrett](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/multirun320.jpg).

## Verifikation und Grenzen

- Chromium und Firefox mit je 26 Größen bis 1920 × 1080. Die Vergleichstabelle und Hauptaktionen waren ohne Scrollen erreichbar. Zusätzlich wurden [alle Läufe](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run-all1280.jpg), [Medaillen](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run-medals1280.jpg), [Tags](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run-tags1280.jpg) und ähnliche Motive bei je vier Größen geprüft. Lange Listen scrollen innerhalb der Ansicht. [Helles Design](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/run-light.jpg).
- Geprüft wurden in isolierten Sitzungen die Tastatursteuerung, der Challenge-Dialog mit Abbruch und der Serienwechsel in Chromium von 3×3 auf 6×6 einschließlich der 36 Felder im Challenge-Dialog. Externe Dienste und KI blieben ausgenommen. Mit der lokalen API und isolierten Daten wurden Export, Backup, Löschung, Import, Wiederherstellung und Sammlungsreferenzen geprüft.
- Build und Lint erfolgreich. 118 Smoke-Tests und insgesamt 260 Vitest-Tests bestanden. Vite weist weiterhin auf die Größe des Pakets mit Drittbibliotheken hin.

final result: passed

# Design QA für die Galerie · Variante 2

## Referenz und Aufnahme

- [Entwurf](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-fd3db0d4-595d-4ee4-9640-9f2232275265.png) und [Galerie](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery1672.jpg) im Dunkelmodus. Beide Aufnahmen messen 1672 × 941 Pixel, der Browser 1672 × 941 CSS-Pixel bei Pixelfaktor 1. Das erste von zwölf Testmotiven ist ausgewählt. Die insgesamt 24 Läufe umfassen vier Läufe für dieses Motiv mit Gold als bester Medaille.
- [Gesamtvergleich](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery-compare.jpg) und [Detailvergleich](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery-content.jpg) zeigen oben den Entwurf und unten die Anwendung im selben Maßstab. Bilder stammen aus den jeweiligen Galeriedaten. Die gemeinsame Kopfzeile ist etwas höher, die Medaillensymbole sind etwas kleiner. Der zusätzliche Infoknopf zeigt den bisherigen Überblick und den letzten Sieg.

## Befunde und Nachprüfung

- P1 · Die Filter belegten bei 1280 × 720 zwei Zeilen. Der Fortschritt wurde erst durch Scrollen sichtbar. Nach kompakter Anordnung sind die Vorschau, alle Medaillen und die Aktionen [bei 1280 × 720](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery1280.jpg) sichtbar.
- P1 · Auf schmalen Displays liefen die Medaillenfilter über den Rand. Auf kleinen Querformaten konnten Aktionen und Filmstreifen einander überdecken. Die angepassten Umbrüche, einspaltige Ansicht im Hochformat und kompakte Steuerelemente beheben diese Fälle. Geprüft bei [390 × 844](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery390.jpg), [320 × 568](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery320.jpg) und [568 × 320](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery568.jpg).
- P2 · Zusätzliche Filter verdrängten die Bildinformationen. Sie klappen jetzt über der Vorschau auf. Der Inhalt bleibt bei [Medaillen-Jagd](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/galleryHunt1280.jpg) und [vielen Tags](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery-long.jpg) im eigenen Bereich erreichbar. Bei 600 × 500 mit aktivem Tag lag ein Bildpfeil anfangs außerhalb des Bildes. Die Ansicht nutzt dort das Querformat. Alle nachgemessenen Hauptaktionen waren frei erreichbar.
- P2 · Das Symbol im Leerzustand hatte zunächst keine sichtbare Größe. Die gemeinsamen Hinweise für [leere Galerie](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery-empty.jpg) und [leere Filterergebnisse](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery-none.jpg) zeigen jetzt Symbol, Titel und Hilfetext.

## Verifikation und Grenzen

- Chromium und Firefox mit je 24 Fenstergrößen von 320 × 568 und 568 × 320 bis 1920 × 1080, jeweils ohne Filter, mit Tag und mit Medaillen-Jagd. Nach dem Größenwechsel wurde in Firefox auf das neue Layout gewartet. In allen 144 Messungen blieben die Aktionen sichtbar und anklickbar. [Firefox](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/ff-gallery1280.jpg) und [helles Design](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/gallery-light.jpg).
- In Chromium geprüft wurden Bildwechsel, Filmstreifen, Pos1, Ende, Tab, Escape, Filter, Tags, Medaillen-Jagd, Laufdetails, Sammlungsauswahl, beide Löschdialoge mit Abbruch und der Wechsel zu Sammlungen. Kein Anwendungsfehler. Externe Zufallsbildanfragen waren in der Testumgebung gesperrt. Firefox meldete dafür erwartete Netzwerkfehler. Externe Bilddienste und KI wurden nicht geprüft.
- Eine isolierte Instanz der lokalen API hat mit Testdaten einen Galerieeintrag und eine Sammlung angelegt, einen Export und eine Backup-Datei erstellt, das Motiv gelöscht, den Export importiert, die Galerie geleert und das lokale Backup wiederhergestellt. Bild und Sammlungsreferenz stimmten. Die Testdatei ließ sich über die API löschen.
- Build und Lint erfolgreich. 117 Smoke-Tests und insgesamt 259 Vitest-Tests bestanden. Die bestehende Vite-Warnung zur Größe des Pakets mit Drittbibliotheken bleibt bestehen.

final result: passed

# Design QA für Rohdaten & Details · Variante 3

## Referenz und Aufnahme

- [Entwurf](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-edb36285-fb90-45e3-9d7c-43de58a38464.png) und [Umsetzung](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/raw1672.jpg) zeigen die geöffnete Stufen-Tabelle im Dunkelmodus. Die Vorlage misst 1672 × 941 Pixel. Chromium war auf 1672 × 941 CSS-Pixel mit Pixelfaktor 1 eingestellt. Beide Bilder sind gleich skaliert.
- [Gesamtvergleich](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/raw-compare.jpg) und [Detailvergleich](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/raw-content.jpg) zeigen jeweils oben den Entwurf und unten die Anwendung. Die 24 Testsiege ergeben 6, 10, 5 und 3 Siege in aufsteigender Stufenreihenfolge. Die Balken zeigen den Anteil an allen Siegen. Zeit und Züge sind rechtsbündig ausgerichtet. Für die bisherigen Aktionen bleiben die Symbole zum Einklappen, zum Seitenanfang und zur Auswahl verfügbar.

## Befunde und Nachprüfung

1. In der alten Ansicht waren bei 1280 × 720 zwei Stufen, ein Einzellauf und eine Matrixzeile vollständig sichtbar. Die neuen Ansichten zeigen dort [vier Profile](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/raw1280.jpg), [die Einzellauf-Tabelle](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/runs1280.jpg) mit fixiertem Kopf und [alle elf Kennzahlen](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/matrix1280.jpg).
2. Der erste Umbau benötigte bei 568 × 320 noch 121 Pixel in der Breite und 66 Pixel in der Höhe zusätzlich. Die [kompakte Anordnung](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/raw568.jpg) kürzt das Datum und hält die vier Profile nebeneinander. Im [Hochformat](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/raw390.jpg) stehen zwei Profile je Zeile. Nach der Korrektur des Umbruchs bei 640 × 560 und der Abstände bei 480 × 800 passen alle vier Profile mit den 24 Testsiegen in 23 von 24 geprüften Fenstergrößen komplett. Bei 320 × 568 scrollen die Daten um 59 Pixel. Die Aktionen stehen in allen 24 Größen außerhalb der Scrollfläche.
3. Die Matrix benötigte anfangs 23 Pixel zusätzliche Höhe bei 1280 × 720 und später noch 149 Pixel bei 1024 × 600. Geringere Zeilenabstände und [kompakte Erläuterungen](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/matrix1024.jpg) lösen beide Fälle. Auf schmalen Geräten lassen sich die Tabellen horizontal bewegen. Die erste Spalte und die Kopfzeile bleiben sichtbar.
4. Sortierrichtung, Einklappen, Tastaturfokus, Filter, Seitenwechsel, Rücksprung zum Anfang und [helles Design](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/raw-light.jpg) wurden geprüft. Bei 64 Läufen zeigte Seite drei 14 Einträge. Ohne Treffer ist CSV deaktiviert. Die abgefangenen CSV-Anfragen enthielten vier Stufen, zehn gefilterte Läufe und elf Matrixzeilen. JSON ließ sich einlesen. Die Testumgebung blockierte externe Bildanbieter und ersetzte die lokale API. Es gab keine JavaScript-Ausnahme. Tatsächliche Dateischreibvorgänge waren kein Teil dieses UI-Tests.

## Offene Punkte

Keine blockierenden Befunde. Die Messungen gelten für die verwendeten Beispieldaten in Chromium. Lange Tabellen bleiben scrollbar.

final result: passed

# Design QA für Medaillen-Aufstiege · Variante 1

## Referenz und Aufnahme

- Vorlage [Variante 1](C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-4629faef-4bf8-44eb-9fd4-890254e44ac8.png) und [Chromium-Aufnahme](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals1672.jpg) bei 1672 × 941 Pixeln. Das Browserfenster misst 1672 × 941 CSS-Pixel mit Pixelfaktor 1. Beide Ansichten verwenden die gleiche Skalierung.
- Die [Gesamtansicht](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medal-compare.jpg) und der [Ausschnitt](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medal-content.jpg) zeigen oben den Entwurf und unten die Umsetzung. Die Vorschau verwendet die Bilder der Testgalerie. Die Beispielbilder aus dem Entwurf gehören nicht zum Spiel.
- Dunkelmodus, acht Motive, neuester Aufstieg zuerst, Gold ausgewählt, erste von zwei Serien. Der Vergleich zeigt vier Versuche, 37 Sekunden Vorsprung und 24 eingesparte Nettozüge. Die [helle Ansicht](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals-light.jpg) zeigt die Sortierung nach bester Medaille.

## Befunde und Nachprüfung

1. Bei 320 × 568, 568 × 320 und 667 × 375 reichte der Inhalt im ersten Durchlauf 79, 41 und 11 Pixel über den sichtbaren Bereich hinaus. Kleinere Abstände und höhenabhängige Zeilen halten die Navigation und die letzte Vergleichszeile sichtbar. Nachprüfung im [Hochformat](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals320.jpg) und im [Querformat](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals568.jpg).
2. Bei 600 × 505 benötigte der Bildstreifen noch 109 Pixel zu viel. Dieses Format verwendet jetzt [zwei Spalten](C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/medals600.jpg). Bei 550 × 622 beseitigte die geringere Mindesthöhe des Vergleichs den verbleibenden Pixel Überlauf. Bei der letzten Messung blieben in allen 26 Größen von 320 × 568 bis 1920 × 1080 die Ränder der Auswertung innerhalb des sichtbaren Bereichs.
3. Filter, Sortierung, Seitenwechsel, Serienwechsel, Motivwechsel und Rückkehr aus dem Galeriedialog wurden mit isolierten Daten geprüft. Bei alten Läufen ohne Vorlage zeigt die Tabelle die gespeicherten Werte und kennzeichnet den fehlenden Vergleich. Der Fokus kehrte zu „Details öffnen“ zurück. Die Protokolle enthalten absichtlich blockierte externe Bildanbieter beim Start der Testumgebung. Es gab keine JavaScript-Ausnahme.

## Offene Punkte

Keine blockierenden Befunde. Die Seitenauswahl bietet zusätzlich zu den Pfeilen den direkten Sprung per Auswahlliste. Schrift und Kopfzeile folgen der bestehenden Statistik. Die Messungen beziehen sich auf die Beispieldaten in Chromium.

final result: passed

# Design QA für Verlauf & Trends · Variante 1

## Nachprüfung der Achsenbeschriftung in der Verteilung

Die erste Prüfung erfasste den Überlauf des gesamten Diagrammbereichs. Die schräge Schrift konnte dennoch innerhalb der SVG-Grafik abgeschnitten werden. Der Nachtest prüft die tatsächlichen Textränder in Chromium mit einer längeren Zeitreihe im Dunkelmodus. Die Beschriftungen stehen jetzt waagerecht. Die schmalen Balken für leere Bereiche behalten ihre Position und verdrängen keine Intervallangaben.

Bei 1920 × 1080 waren alle 16 belegten Zeitintervalle sichtbar. Zwischen Text und Unterkante der Grafik blieben rund 11 Pixel. In neun Fenstergrößen von 320 × 640 bis 2560 × 1440 lagen alle angezeigten Beschriftungen vollständig innerhalb der Grafik. Auf schmalen Bildschirmen zeigt die Achse eine Auswahl der Intervalle. Die Balken und ihre Detailinformationen bleiben erhalten. Die Vergleichsbilder heißen `axis-before1920.png` und `axis-final1920.png`.

## Referenz und Aufnahme

- Gewählter Entwurf unter `C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-e1a3e840-3d58-4e34-9c17-dd11cbf8ffd6.png`.
- Die Chromium-Aufnahmen liegen unter `C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc`. `trend-compare.jpg` zeigt oben den Entwurf und unten die Anwendung bei gleichem Maßstab. Vorlage und Aufnahme `trend1672.jpg` messen 1672 × 941 Pixel, Pixelfaktor 1, helles Design und reduzierte Bewegung.
- Einstieg über „Verlauf für Normal“ mit zehn Läufen aus 24 isolierten Testsiegen. Die Beispielreihe in der App hat einen Median von 69 Aktionen, im Entwurf steht 68. Die Berechnung verwendet weiterhin die gespeicherten Messwerte.

## Abgleich und Korrekturen

- Die bisherigen zwei übereinanderstehenden Diagramme nutzen abwechselnd die volle Breite. Die Umschaltung, Messwerte, Zeiträume und Stufen stehen über dem Diagramm. Nur der Verlauf hat den Schalter für den 5er-Trend. Vergleichswerte stehen unter dem Diagramm und schalten ihre Hilfslinien einzeln. Die obere Navigation ersetzt die doppelten Rückwege unter den Diagrammen.
- Bei 720 × 540 Pixeln verdeckte die Fußzeile zunächst die Kennzahlen. Das kompakte Querformat korrigiert die Höhe. Mit der Stufe „Normal“ blieben Filter, Verlauf, Kennzahlen und Navigation in allen 17 unten beim Dashboard aufgeführten Fenstergrößen ohne Scrollen erreichbar. Im schmalen Format lässt die Achse einzelne Beschriftungen aus. Die Datenpunkte bleiben erhalten.
- Bei einem älteren Lauf ohne Aktionsdaten nahm der Leerzustand zunächst zu viel Platz ein. In `trend-legacy320.jpg` und `trend-legacy568.jpg` bleibt jetzt der Hinweis auf die verfügbaren Laufzeiten sichtbar. Auch die leere Verteilung passt in 320 × 640 Pixel.
- Geprüft wurden mehrere Stufen, ein bis drei Läufe, die Anzeige des 5er-Trends, der Wechsel zu Zeit, die Bestwertlinie, unterschiedliche Zeiträume für Verlauf und Verteilung und der erneute Einstieg vom Dashboard. `trend-dark.jpg` zeigt den Dunkelmodus, `distribution1280.jpg` die Verteilung mit allen Stufen. Die Prüfung erfolgte in Chromium mit Testdaten. Die persönliche Sichtprüfung steht aus.

**Ergebnis** – Technischer Bildvergleich bestanden.

# Design QA für die Statistik · Variante 3

## Referenz und Aufnahme

- Vorlage für den Stufenvergleich unter `C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-1fa82eff-a60c-4200-bd86-d93154e43cf7.png`.
- Die Chromium-Aufnahme `stats1672.jpg` liegt mit den weiteren Aufnahmen unter `C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc`. Vorlage und Aufnahme haben 1672 × 941 Pixel bei Pixelfaktor 1. Der Vergleich `stats-compare.jpg` zeigt oben den Entwurf und unten die Umsetzung im gleichen Maßstab.
- Alle 24 Siege stammen aus isolierten Testdaten. Die Vorauswahl „Normal“ zeigt zehn Siege, sieben davon ohne Hilfe, sowie 1:23 und 56 Züge für den letzten Lauf.

## Prüfung und Korrekturen

- Die erste Ansicht übernahm Hintergrund und Innenabstand der bisherigen Übersicht. Ein eigener CSS-Selektor trennt die beiden Bereiche. Die beiden Spalten, der Fußbereich und die vier unteren Schaltflächen entsprechen nun der Vorlage. Die kleinen Raster zeigen die tatsächlichen Größen 3 × 3 bis 6 × 6. „Weitere Auswertungen“ ergänzt den direkten Zugang zur Matrix.
- In kleinen Fenstern war „Verlauf für …“ angeschnitten. Im Hochformat stehen die Bereiche jetzt untereinander, im flachen Querformat sind Kopfzeile und Abstände kompakter. Im Test mit „Normal“ blieb der Stufenvergleich ohne Überlauf bei 320 × 640, 360 × 720, 375 × 667, 390 × 844, 412 × 740, 568 × 320, 667 × 375, 720 × 540, 768 × 1024, 800 × 600, 844 × 390, 920 × 460, 970 × 580, 1024 × 600, 1280 × 720, 1366 × 768 und 1672 × 941.
- „Leicht“ fokussierte sechs Läufe im Verlauf. „Alle Stufen“ zeigte 18 Siege ohne und sechs mit Hilfe. Die fünf bisherigen Diagrammkarten, Matrix, Medaillen, Löschrückfrage mit Abbruch, Pfeiltasten, Enter, V und Rückkehr zur Auswahl wurden geprüft. „Zum Seitenanfang“ setzt den inneren Scrollbereich in Matrix und Laufanalyse zurück.
- Weitere Zustände zeigen `stats-dark.jpg`, `stats-empty.jpg` und `stats-legacy390.jpg`. Fehlende Detailprofile sind separat gekennzeichnet. Die langen Detailberichte behalten einen eigenen Scrollbereich.
- Build, Lint und 253 Tests einschließlich 111 Smoke-Tests bestanden. Vite meldet weiterhin die Größe des Vendor-Bundles. Browserprüfung in Chromium mit Testdaten. Eine persönliche Sichtprüfung steht aus.

**Ergebnis** – Technische Prüfung des Stufenvergleichs bestanden.

# Design QA für die Spielstände · Variante 2

## Nachprüfung der Bildschärfe

Der erste Layouttest verwendete große Testbilder als Miniaturen und verdeckte dadurch den Auflösungsverlust. Der Nachtest nutzt die reguläre Funktion `createPreviewImage` und die Vite-API mit isolierten Spielständen. In Chromium bei 1280 × 720 ist die rechte Ansicht 686 Pixel breit. Die Liste verwendet eine Miniatur mit 180 × 73 Pixeln. Rechts kommt das gespeicherte Spielbild mit 1060 × 432 Pixeln an. Der Inhalt der Antwort stimmt bytegenau mit dem gespeicherten Bild überein.

`save-preview-comparison.png` im Aufnahmeverzeichnis zeigt oben die vergrößerte Miniatur im Ersatzfall und unten dasselbe Motiv in der neuen Detailansicht. Geprüft wurden auch die Auswahl einer älteren Einzeldatei, das Wechseln des Motivs sowie Erstellen, Laden, Aktualisieren und Löschen isolierter Testspielstände. Nur für die ausgewählte Partie wurde beim Öffnen ein großes Bild angefordert.

## Referenz und Aufnahme

- Gewählte Vorlage unter `C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-5ebf7059-8b41-4663-b23d-e6a9c8ea1576.png`.
- Chromium-Aufnahme unter `C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/saves1672.jpg`. Die weiteren Vergleichsbilder liegen im selben Verzeichnis.
- Beide Bilder messen 1672 × 941 Pixel. Die Anwendung lief bei 1672 × 941 CSS-Pixeln mit Pixelfaktor 1, reduzierter Bewegung und hellem Design. „Am Bergsee“ ist die erste von fünf offenen Partien. Die Motive stammen aus lokalen Testdaten, darunter `selection-lake.webp`.
- `saves-compare.jpg`, `saves-header.jpg` und `saves-content.jpg` zeigen jeweils oben den Entwurf und unten die Anwendung im gleichen Maßstab.

## Abgleich und Korrekturen

1. Bisher waren bei 1280 × 720 zwei von fünf Partien vollständig sichtbar. Die Seite mit Liste und Vorschau zeigt alle fünf Einträge und trennt das Löschen aller Partien von den Aktionen zur gewählten Partie. Vergleiche `saves-alt1280.jpg` und `saves1280.jpg`.
2. Im ersten Durchlauf standen die Navigationssymbole über der Beschriftung. Die korrigierte Zeile zeigt die Symbole daneben. Die Übersicht und die große Vorschau beginnen wie im Entwurf direkt unter der Navigation. Beide Aktionen in der Vorschau sind unten ausgerichtet.
3. Bei 640 × 360 lagen die Aktionen zunächst außerhalb des Fensters. Die kompakte Queransicht behält beide Spalten bei. Bei 568 × 320 zeigt die Liste nur noch Bild und Titel, die weiteren Daten stehen bei der Vorschau. Die Seitenwahl verdeckte zunächst die letzte Zeile. Nach Anpassung der Abstände sind auch auf Seite fünf alle fünf Partien sichtbar. Siehe `many568.jpg`, `many640.jpg`, `many844.jpg` und `many320.jpg`.
4. Im Hochformat folgt die Vorschau unter der Liste. Für kleine Breiten bleiben die Symbole mit zugänglichen Namen erhalten. Siehe `saves390.jpg`. `saves-dark.jpg` zeigt den Dunkelmodus, `saves-empty.jpg` den leeren Zustand mit korrigiertem Ordnersymbol.
5. Kleine Abweichungen zur Vorlage betreffen den Ausschnitt der gespeicherten Vorschaubilder, den Farbton der bildabhängigen Oberfläche und die Spaltenbreite. Sehr lange Titel werden mit Auslassungspunkten gekürzt und behalten den vollständigen Titel als Tooltip.

## Funktionsprüfung

- Bei fünf Partien waren die Aktionsflächen in allen 18 geprüften Fenstergrößen ohne Scrollen erreichbar. Mit 25 Partien auf fünf Seiten wurden neun Größen geprüft. Der Test erfasste Überlauf und die Erreichbarkeit der Schaltflächen über ihren Mittelpunkt.
- Mit 26 Testpartien wurde der einzige Eintrag auf Seite sechs gelöscht. Auswahl und Fokus wechselten zum letzten Eintrag auf Seite fünf. Einzelnes und vollständiges Löschen sowie Abbrechen der Rückfragen wurden mit simulierten API-Antworten geprüft. „Farbenflug“ wurde mit 59 Zügen und 1:31 Minuten pausiert geladen.
- Pfeile, Strg + Pos1, V, F1, Schnellaktionen, Wechsel zu Galerie, Sammlungen und Statistik, Rückkehr zur Auswahl sowie das Haus zur Startseite geprüft. Externe Bilddienste waren für den Browserlauf absichtlich blockiert. Die Netzwerkfehler betrafen externe Anbieter.
- Build und Lint erfolgreich, alle 252 Vitest-Tests einschließlich 110 Smoke-Tests bestanden. Die Vite-Warnung zur Größe des Pakets für Abhängigkeiten besteht weiterhin.
- Keine echten Spielstände geändert. Keine Prüfung auf physischen Mobilgeräten oder mit Screenreader.

final result: passed

---

# Design QA für den Bildzuschnitt · Variante 2

## Referenz und Aufnahme

- Vorlage unter `C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-b2ece4c5-1c76-4bc3-af31-2056ef2401f4.png`.
- Browseraufnahme unter `C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/crop1672.jpg`. Die weiteren Aufnahmen liegen im selben Verzeichnis.
- Entwurf und Aufnahme messen jeweils 1672 × 941 Pixel. Chromium lief mit 1672 × 941 CSS-Pixeln, Pixelfaktor 1 und reduzierter Bewegung. Die Vergleiche zeigen oben die Vorlage, unten die Anwendung im gleichen Maßstab.
- Heller Modus, Upload des lokalen Bergsees aus `selection-lake.webp`, Ausschnitt mit 0 % zusätzlichem Zoom, ohne Drehung und mit 4 × 4 Feldern.

## Abgleich und Korrekturen

1. Im bisherigen Zuschnitt verdeckte die Vorschau bei 390 × 844 den Bildmodus und bei 844 × 390 zwei Schwierigkeitsstufen. Der Spielstart lag im Querformat unter dem Fensterrand. Siehe `vorher-zuschnitt-390.jpg` und `vorher-zuschnitt-844.jpg`. Im neuen Layout hat die Vorschau einen eigenen Bereich zwischen Kopfzeile und Werkzeugen. `crop390.jpg` und `crop844.jpg` zeigen die korrigierten Zustände.
2. In der ersten Umsetzung beanspruchten die Werkzeuge und der Bildnachweis bei 568 × 320 mit Zufallsbild 15 Pixel zu viel. Im niedrigen Querformat stehen Bildmodus und Werkzeuge rechts neben der Vorschau. Die Schaltflächen bleiben unten sichtbar, siehe `croprandom568.jpg`. Die Modusschalter richten ihre Breite nach dem Text aus, die Zurücksetzen-Aktion behält auch ohne Text ihren zugänglichen Namen.
3. Im Gesamtvergleich `crop-compare.jpg` entspricht der quadratische Rahmen mit ca. 443 Pixeln Kantenlänge bei 1672 × 941 der Vorlage mit ca. 448 Pixeln. Das Foto bleibt unverzerrt. Zu Beginn bildeten leere Flächen breite dunkle Streifen. Nun erscheint außerhalb der Bildgrenzen ein abgedunkelter, weichgezeichneter Hintergrund. Er ist von der Auswahl und vom Export ausgeschlossen.
4. `crop-header.jpg` zeigt die gemeinsame Kopfzeile. `crop-content.jpg` zeigt Zoom, Drehen, Zurücksetzen, die Schwierigkeitswahl und den Start. Die Miniaturraster geben die tatsächliche Feldzahl wieder. Der Regler ist grün und die Hintergrundfarbe folgt der Bildstimmung. `cropdark.jpg` zeigt den Dunkelmodus mit einem gedrehten 5 × 5-Motiv.

## Funktionsprüfung

- [x] Je 51 Fenstergrößen mit eigenem Bild und mit Zufallsbild in Chromium. Bei den geprüften Zuständen blieben die Aktionen ohne Scrollen erreichbar. Die kleinsten Ansichten waren 320 × 640 und 568 × 320.
- [x] Alle vier Schwierigkeitsstufen, Rasteranzahl, Bildmodus, Drehung des Gesamtbilds, Zurücksetzen, Ziehen, Mausrad, Tastatursteuerung, F1, F8, Kontextmenü, Hell- und Dunkelmodus sowie Spielstart im Browser geprüft.
- [x] Fortsetzen über die Startseite erhielt 5 × 5, Drehung um 90 Grad, 25 Prozent Zoom und die Verschiebung um 24 bzw. −24 Einheiten. Die Vorschau ohne Hilfslinien und das 1800 × 1800 Pixel große Spielbild wurden auf 42 × 42 Pixel verkleinert. Die mittlere absolute Abweichung pro Farbkanal lag bei 1,92 von 255.
- [x] Bei gesperrten externen Anbietern funktionierten der lokale Ersatz, die Suche mit geändertem Begriff, das Leeren der Suche und Esc. Keine unerwarteten Konsolenfehler oder unbehandelten Browserfehler im abschließenden Funktionstest.
- [x] Wechsel zwischen Original und neuem Galerie-Zuschnitt, Wiederherstellung des Entwurfs und Tab-Reihenfolge im Komponententest geprüft. Build, Lint, 109 Smoke-Tests und alle 251 Vitest-Tests erfolgreich. Die Vite-Warnung zur Größe des Pakets für Abhängigkeiten besteht weiterhin.
- Isolierte Testdaten. Kein Test mit echten Spielständen, externen Bilddiensten, physischen Mobilgeräten oder Screenreadern. Die technische Prüfung ersetzt die persönliche Abnahme nicht.

final result: passed

---

# Design QA für die Bildauswahl · Variante 1

## Referenz und Aufnahme

- Der Entwurf liegt unter `C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-434648d2-08be-4124-b841-43b8a35d6b34.png`.
- Die Browseraufnahme liegt unter `C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/choice1672.jpg`. Die weiteren Aufnahmen liegen im selben Verzeichnis.
- Die Vorlage und die Aufnahme haben 1672 × 941 Pixel. Chromium lief mit 1672 × 941 CSS-Pixeln, Pixelfaktor 1 und reduzierter Bewegung. Beide Hälften der Vergleiche wurden identisch skaliert. Oben steht die Vorlage, unten die Umsetzung.
- Heller Modus, leere Eingabefelder und isolierte Daten mit fünf offenen Partien, neun Siegen, neun Motiven und einer Sammlung. `choice-dark.jpg` zeigt die dunkle Darstellung.

## Vergleich und Korrekturen

1. Im Gesamtvergleich `choice-compare.jpg` stimmen die Aufteilung in drei Karten, die gemeinsame Höhe der Schaltflächen, die vier Zugänge und die Position der Backups überein. Das Hellgrün hinter den Karten übernimmt die lokale Bildstimmung. Drei separat erstellte WebP-Motive unterscheiden sich im Detail vom Entwurf.
2. In der ersten Fassung nutzte die Kopfzeile eine Ersatzschrift. `choice-header.jpg` zeigt die korrigierte Kopfzeile mit der lokal eingebundenen Schrift Outfit, F8 und F1. `choice-content.jpg` zeigt Bildausschnitte, Eingabefelder, Upload-Zone und Schaltflächen. Die etwas kompakteren Überschriften, kontrastreicheren Platzhalter und Lucide-Symbole bleiben als kleine optische Abweichungen.
3. Bei 320 × 640 fehlten zunächst 21 Pixel für die Backups. Die kompakteren Karten und ein zweizeiliges Prompt-Feld lösen das Problem. Siehe `choice320.jpg` und `choice390.jpg`. In flachen Querformaten haben Eingaben und Aktionen Vorrang vor den dekorativen Fotos. Bei 568 × 320 entfallen die Fotos ganz.
4. Bei 1024 × 576 fehlten anfangs sieben Pixel. Die Bildhöhe passt sich nun der Fensterhöhe an. Bei 720 × 605 benötigten gestapelte Karten noch acht Pixel zu viel. Sie stehen dort jetzt nebeneinander. Siehe `choice1024.jpg`, `choice720.jpg` und `choice520.jpg`. Der abschließende Durchlauf über 51 Fenstergrößen ergab in der Bildauswahl im Ausgangszustand weder Seitenüberlauf noch Schaltflächen außerhalb des Fensters. Lange Statusmeldungen und manuell vergrößerte Textfelder dürfen die Seite verlängern.

## Bedienung und Grenzen

- [x] Über „Spiel starten“ zur Bildauswahl, per Haus oder Esc zurück, F1 und F8, Wechsel zwischen Hell und Dunkel.
- [x] Dateiauswahl per Enter, simulierte Drag-and-drop- und Zwischenablageereignisse mit Bilddatei, Suchbegriff löschen, Prompt mit Umschalt + Enter und Absenden mit Enter. Der Zuschnitt öffnete sich mit dem Testbild.
- [x] Alle vier Datenfenster geöffnet und mit Esc geschlossen. Der Fokus kehrte jeweils zur zugehörigen Schaltfläche zurück. Gemessene Sichtbarkeit bezieht sich auf die Bildauswahl. Listen in separaten Fenstern können scrollen.
- [x] Backup-Dialog geöffnet und abgebrochen, Export mit simulierter Serverantwort geprüft. Keine echten Backups oder Spielstände verändert.
- [x] Konsole und Laufzeitfehler kontrolliert. Die isolierte Sitzung blockierte externe Bildanbieter absichtlich. Bei Suche und Zufall öffnete sich der Zuschnitt mit dem lokalen Ersatzbild. Keine weiteren Fehler im abschließenden Funktionstest.
- [x] Build, ESLint, 109 Tastaturtests und alle 251 Vitest-Tests erfolgreich. Vite warnt vor der Größe des gemeinsamen Pakets für Abhängigkeiten.
- Live-KI, externe Bildanbieter, physische Mobilgeräte und Screenreader wurden nicht getestet. Der technische Vergleich ersetzt die persönliche Abnahme nicht.

final result: passed

---

# Design QA für den Startbildschirm · Variante 2

## Referenz und Aufnahme

- Vorlage unter `C:/Users/kerts/.codex/generated_images/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/exec-9c29eda1-9a61-4048-b801-20430dd3173e.png`.
- Browseraufnahme unter `C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/start1672.jpg`. Im selben Ordner stehen `start-compare.jpg` für die Gesamtansicht, `start-header.jpg` für die Kopfzeile und `start-content.jpg` für Aktionen und Fortschritt. Oben steht jeweils der Entwurf, unten die Umsetzung.
- Vorlage und Aufnahme messen jeweils 1672 × 941 Pixel. Chromium lief mit 1672 × 941 CSS-Pixeln und Pixelfaktor 1. Für den Vergleich wurden beide Ansichten gleich skaliert.
- Heller Modus mit gespeicherter Partie „Am Bergsee“, 4 × 4, 1:23, fünf offenen Partien, neun Siegen und neun Motiven. Die isolierten Daten ergeben fünf Motive für Bronze. Die Vorlage nennt beispielhaft drei für Silber. Die Kacheln werden bei jedem Start neu gemischt.

## Befunde und Korrekturen

- Im ersten Vergleich saßen die Schaltflächen oben am Fensterrand. Im zweiten Durchlauf liegen sie auf Höhe der Wortmarke. Die Tastenkürzel sind sichtbar und die Abstände der Fortschrittszahlen folgen der Vorlage. Outfit, dunkle Schrift, weiße Leisten und die grüne Hauptaktion entsprechen der Spielansicht. Die Medaillen verwenden kontrastreiche beschriftete Lucide-Symbole.
- Das separat erstellte WebP-Panorama bleibt im Hintergrund. Das animierte Beispielbrett übernimmt bei einem Spielstand dessen Vorschaubild. Ausschnitt, Berge und Kacheln weichen deshalb im Detail von der Vorlage ab. Die Schrift steht auf einer abgedunkelten Fläche.
- Bei 568 × 320 rutschten Spielaktionen zunächst unter den Fensterrand. Die kürzere Kopfzeile und einreihige Aktionsleiste beheben das im Querformat. Bei 320 × 640 sind nach Anpassung der Bildhöhe auch die Medaillenfilter vollständig sichtbar. Bei sehr kurzen Fenstern ist Scrollen für Zusatzinformationen erforderlich.
- Beim nachträglichen Laden der Partie blieb der Fokus zunächst auf „Spiel starten“. Er wechselt jetzt zum Fortsetzen, sofern der Nutzer noch keine andere Aktion fokussiert hat. Der sichtbare Fokusrahmen ist beabsichtigt.
- Beim Fortsetzen konnte der erste Animationszeitpunkt zu einer negativen Lautstärke führen. Die Überblendung beginnt frühestens bei null. Das Musikmenü vermeidet außerdem einen React-18-Hinweis zur DOM-Referenz. Im abschließenden Interaktionstest traten diese Fehler nicht erneut auf.

## Geprüfte Bedienung

- [x] Hauptaktionen und seitlichen Überlauf bei 1672 × 941, 1280 × 720, 1024 × 600, 940 × 720, 844 × 390, 768 × 1024, 601 × 440, 568 × 320, 390 × 844 und 320 × 640 kontrolliert.
- [x] Leerer Start, langer Name, Hell- und Dunkelmodus, reduzierte und normale Bewegung, Funktionsübersicht, Tastaturfokus, Pfeile, F1, F8, Esc und Kontextmenü geprüft.
- [x] Bildauswahl, Laden einer pausierten Partie, Rückkehr zur Statistik, Medaillenfilter, Medaillenjagd, Musikmenü und Stilwahl mit Testdaten geprüft.
- [x] Reale Spielstände wurden nicht verändert. Physische Mobilgeräte, Screenreader, externe Musikdienste und das Schließen des Benutzerfensters wurden nicht getestet.

final result: passed

---

# Design QA für die Spielansicht · Variante 1

## Referenz und Prüfumgebung

- Die lokale Vorlage `var1.png` und die Aufnahme `v1-1672.jpg` liegen unter `C:/Users/kerts/.codex/visualizations/2026/12/12/01a26c56-8b10-7c12-8820-2c7edb5f1bdc/`. Beide haben 1672 × 941 Pixel. `review.jpg` zeigt den Vergleich nebeneinander.
- Playwright mit Chromium, Gerätepixelfaktor 1, deutsche Oberfläche, isolierte Testdaten und ein 4×4-Puzzle im hellen Modus. Ergänzend wurden der Dunkelmodus, reduzierte Bewegung und eine 3×3-Medaillenrunde geprüft.
- Fenstergrößen in CSS-Pixeln waren 320 × 640, 390 × 844, 568 × 320, 667 × 375, 701 × 690, 768 × 1024, 844 × 390, 915 × 412, 1024 × 600, 1280 × 510, 1280 × 720, 1366 × 650 und 1672 × 941. Diese Messungen simulieren Fenstergrößen im Browser. Reale Mobilgeräte und Screenreader wurden nicht getestet.

## Vergleich und Korrekturen

- In der Gesamtansicht entsprechen Kopfzeile, große Spielmitte und die zwei Seitenspalten dem Entwurf. Die helle Fläche übernimmt eine dezente Motivfarbe. Petrol kennzeichnet Pause, Grün den empfohlenen Zug. Die Zeit und die Zugzahl verwenden Outfit und Ziffern mit fester Breite.
- Das echte Spielfeld zeigt eine zufällige Anordnung und die vorhandenen Kachelmarkierungen. Die Vorschau behält das interaktive Raster. Die Bereiche für Zeit, Züge, Zielbild und Werkzeuge wurden separat verglichen. Bei 1280 × 720 misst das quadratische Brett 583 × 583 Pixel.
- Die Kopfzeile behält zusätzliche Funktionen wie Speicherstatus und Schnellaktionen. Der laufende Zielvergleich ergänzt die Vorlage. „Hinweis zeigen“, „Zug zurück“ und „Zug vor“ verwenden die bisherigen Bezeichnungen. „Zur Auswahl“ bezeichnet den bisherigen Abbruch der Runde.
- Auf schmalen Geräten sind Kopfzeile und Symbole getrennt. Im kurzen Querformat stehen die Spielaktionen neben dem Brett. Zielbild, Strategiefokus und Musikquelle folgen bei kompaktem Layout unterhalb der Hauptaktionen.
- Behoben wurden überlappende Symbole, ein angeschnittenes Zielbild bei geöffneten Einstellungen, zu ähnliche aktive und gesperrte Schaltflächen sowie eine abgeschnittene Schaltfläche „Weiterspielen“ bei 320 × 640. Die Pause verdeckt den gesamten Brettbereich.

## Geprüfte Bedienung

- [x] Sichtbare Begrenzungen und Treffpunkte für Brett, Kopfzeile und Hauptaktionen in der normalen Runde bei allen 13 Größen kontrolliert. Kein horizontaler Seitenüberlauf.
- [x] Hinweis, Zug spielen, Zug zurück und vor, Pause und Fortsetzen, Geisterbild, Heatmap, Musik, Helligkeitsmodus und Rückkehr zur Auswahl ausprobiert.
- [x] Tab überspringt geschlossene Bereiche. Enter öffnet die Rundendetails, Esc gibt den Fokus an deren Überschrift zurück. Brettfokus, Strg+Z, Strg+Y, F1 und F8 geprüft.
- [x] Im Medaillenlauf sind acht Spielhilfen gesperrt. Zielbild und strategischer Fokus bleiben erreichbar.
- [x] Keine unbehandelten JavaScript-Fehler in den abgeschlossenen Browserläufen.

final result: passed

---

# Design QA: Kontextmenü

source visual truth path: `C:\Users\kerts\AppData\Local\Temp\codex-clipboard-321135b1-5d0a-4ec6-8cae-502d5df6a9c7.png`
implementation screenshot path: `C:\Eigene Dateien\HTML\schiebepuzzle\preview.context-menu.jpg`
viewport: 1280 x 720 CSS px, devicePixelRatio 1
source and implementation pixel dimensions: source 1608 x 978 px; implementation 1280 x 720 px; comparison normalized to the shared context-menu region
state: Startseite, Lightmodus, Kontextmenü geöffnet per Rechtsklick

## Vergleich

- Full-view comparison: Die Menüposition, die helle Oberfläche und die visuelle Vordergrundhierarchie wurden gegen die Lightmodus-Referenz geprüft.
- Focused region comparison: Kontextmenü inklusive Außenrand, Halo, Gruppenflächen und Kategorie-Titeln.
- Primary interaction tested: Rechtsklick öffnet das Menü; Hover und aktiver Fokus zeigen die farbige linke Akzentkante; Escape schließt es; Menüeinträge bleiben per Tastatur fokussierbar.
- Console errors checked: keine relevanten Browserfehler festgestellt.

## Findings

Keine offenen P0-, P1- oder P2-Abweichungen.

- Farben und Tokens: Die Menügrundfläche ist im Lightmodus hell und neutral umgesetzt. Der cyan-blaue Rand und der Halo sind auf die äußere Menüfläche begrenzt.
- Kategorie-Farben: Nur Gruppenlabels und Kategorieflächen verwenden weiterhin die bestehenden `--image-accent-*`-Variablen.
- Aktionsflächen: Hover-, Fokus- und aktive Zeilen sowie Trenner bleiben neutral und übernehmen keine Themenfarbe.
- Aktionsrahmen: Die Themenfarbe erscheint nur als 4-Pixel-Akzentkante links an Hover-, Fokus- und aktiven Zeilen.
- Lightmodus: Aktionsfelder bleiben hell und neutral; Kategorieflächen behalten ihre Themenfarbe.
- Spacing und Layout: Keine Änderungen an Position, Größe, Innenabständen, Gruppenabständen oder Eintragsstruktur.
- Barrierefreiheit: Bestehende Fokus- und Tastaturinteraktionen bleiben unverändert.

## Implementation Checklist

- [x] Plum-Charcoal-Menüfläche umgesetzt
- [x] Leuchtenden cyan-blauen Außenrahmen ergänzt
- [x] Zurückhaltenden Halo und Schatten ergänzt
- [x] Kategorie-Farben auf Kategorien begrenzt
- [x] Aktionsflächen neutral hervorgehoben
- [x] Build erfolgreich
- [x] Lint erfolgreich

## Follow-up Polish

Keine notwendigen P3-Anpassungen.

final result: passed
