# DMS-Demo

## Start

`index.html` direkt im Browser öffnen. HTML, CSS, JavaScript und Muster-PDFs funktionieren offline, ohne Installation, Build, Anmeldung oder Backend. Den vollständigen Ordner einschließlich `data.js` und `assets/pdfs` weitergeben.

Die Startseite bietet Volltextsuche und vier vorbereitete Aktenschränke mit insgesamt 42 fiktiven Dokumenten. Ein Klick auf einen Schrank oder eine seiner Ansichten öffnet ihn. Neue Aktenschränke legst du unten auf der Startseite an.

## Kopfzeile und Bedienung

Eine feste Kopfzeile enthält Logo „DMS“, Start (Haus), **Kategorien**, für Administratoren das Zahnrad, das Suchfeld (mit Lupe), **Dokument hinzufügen** und rechts die Benutzerumschaltung. Escape schließt das Panel und gibt den Fokus zurück.

- **Lupe:** Sie fokussiert das Suchfeld in der Kopfzeile; Eingaben dort suchen auf jeder Seite global. In einer Dokumentenansicht öffnet sie die Suche innerhalb der aktuellen Kriterien; „Alle Dokumente“ übernimmt den Suchtext in die globale Suche. Aus der Verwaltung führt sie zur globalen Suche.
- **Kategorien** öffnet unter der Kopfzeile ein Panel über die volle Breite mit Kategoriesuche und den Reitern „Filtern“ und „Gruppieren“; Schränke oder Trefferliste rücken nach unten.
- **Filtern:** Ein Klick wählt eine Kategorie aus, ein weiterer Klick hebt sie auf. Kategorien derselben Obergruppe werden mit ODER, verschiedene Obergruppen mit UND verbunden (Finanzen, Rechnungen, Verträge ergeben `21 · Finanzen UND (Rechnungen ODER Verträge)`). Die Kriterien erscheinen auch bei geschlossenem Panel als entfernbare Chips; „Filter zurücksetzen“ löscht alle. Der Schalter „Nur genau diese Kategorien“ zeigt nur Dokumente, die keine weiteren Kategorien tragen; er wird mit der Ansicht gespeichert. Die erste Auswahl auf Start oder in der Verwaltung öffnet die freie Suche und übernimmt den Suchtext. In gespeicherten Ansichten gilt eine Änderung erst nach „Ansicht speichern“.
- **Gruppieren:** Kategorien oder Datum (Jahr, Monat, Tag), unabhängig von den Filtern, als Chip über der Liste.
- **Demo:** Vorführung, Demo-Steuerung und Rechte-Schalter erscheinen nur mit `index.html?demo`.

Die Vorführung startet automatisch: Startseite, gespeicherte Suche mit Rechteentzug, danach Weitergabe von Anna an Ben und Kategorisierung. „Anhalten“ oder eine manuelle Aktion pausiert die Vorführung. Beim eigenen Erkunden wird der Vorführbereich kompakt. „Demo neu starten“, Neuladen und Neustart der Vorführung stellen sämtliche Ausgangsdaten, Ansichten und Rechte wieder her.

Optional über HTTP starten: `python -m http.server 8080`, dann `http://localhost:8080` öffnen.

## Filtern und Dokumente bedienen

- Erste Kategorie anklicken oder in den Filterbereich ziehen. Eine weitere Kategorie auf einen bestehenden Filter ziehen: gemeinsame **ODER-Gruppe**. Die gemeinsame Umrandung und „ODER“ machen die Verbindung sichtbar.
- Eine Kategorie daneben, in einen UND-Zwischenraum oder auf „＋ UND-Gruppe“ ziehen: eigene Gruppe, mit den anderen Gruppen durch **UND** verknüpft. Beispiel: `21 · Finanzen UND (Rechnungen ODER Verträge) UND (IT & Digitalisierung ODER Gebäude & Räume)`.
- Bereits ausgewählte Kriterien lassen sich nachträglich zusammenziehen oder wieder trennen. Leere Gruppen verschwinden; identische Kategorien innerhalb derselben Gruppe werden nicht doppelt angelegt. Alternativ per „＋ ODER“ beziehungsweise „＋ UND-Gruppe“ und Auswahldialog arbeiten.
- X am Kriterium entfernt nur den Suchfilter. „Ansicht speichern“ erhält die gesamte Gruppenstruktur, Suchtext und Treffergruppierung. Anderer Name oder anderer Schrank legt eine weitere Ansicht an; gleicher Name im bisherigen Schrank aktualisiert die aktuelle Ansicht.
- Es gibt nur **Kategorien**. Hauptkategorien sind frei benennbare Gruppen (im Beispiel „Bereiche“, „Dokumentart“ und „Themen“), darunter liegen die eigentlichen Kategorien. Ein Dokument kann beliebig viele Kategorien tragen. Eine Oberkategorie als Filter umfasst ihre lesbaren Unterkategorien.
- „Gruppieren“ gliedert die Treffer nach einer Kategorieebene und ändert die Filterlogik nicht. Das X daneben entfernt diese Treffergruppierung.
- Die kompakte Liste nutzt die gesamte Breite. Titel, Kategorien, Dateityp und Datum stehen in eigenen Spalten. Titel anklicken öffnet die Dokumentansicht als Dialog, ohne seitliche Vorschau. Die drei Punkte öffnen die Zeilenaktionen. PDFs sind aus dem Dialog separat aufrufbar.

## Rollen, Suche und lokale Dokumente

Anna und Ben teilen denselben Bearbeitungsstand im Browser-Tab. Oben auf den Namen klicken, um die Perspektive zu wechseln. Ein Dokument ist lesbar, wenn der Benutzer in jeder Gruppe, in der das Dokument Kategorien trägt, mindestens eine davon lesen darf. Dokumente ohne Kategorie (Posteingang) sehen alle. Filter erweitern keine Rechte.

Entzogene Kriterien bleiben mit Ausrufezeichen und Tooltip in ihren Gruppen sichtbar und werden bei der Suche übersprungen. Eine dadurch vollständig inaktive Gruppe schränkt die Treffer nicht mehr ein.

Die Volltextsuche durchsucht hinterlegte Dokumenttexte, Titel, Aktenzeichen, Absender, Dateinamen, Dateityp und lesbare Kategorien. Mehrere Wörter müssen alle vorkommen; Großschreibung und Umlaute werden tolerant behandelt. Startseitensuche gilt für alle lesbaren Dokumente; „Als Ansicht weiterfiltern“ übernimmt sie in den Filtereditor. **PDF-Anhänge werden nicht automatisch ausgelesen**: Bei neu hinzugefügten PDFs ist der separat eingegebene Dokumenttext durchsuchbar. Die Beispieldokumente haben vorbereitete Textinhalte.

„Dokument hinzufügen“ legt ein lokales Dokument mit HTML-Textansicht an. Optional ein PDF bis 20 MB anhängen. Die Liste zeigt bei einem PDF-Anhang PDF, andernfalls HTML als Dateityp. Es gibt keinen Upload und keine dauerhafte Speicherung. Bei einem ungeeigneten oder nicht übernehmbaren Anhang bleibt das Dokument als HTML erhalten. Neuladen und Neustart entfernen lokale Dokumente und Dateiverweise. Eingegebene HTML-Tags werden als Text dargestellt.

„Kategorien ändern“ ersetzt Verschieben und Kategorisieren: Per Checkliste lassen sich beliebige Kategorien setzen oder entfernen, auch aus einer anderen Einheit („Weitergabe“). Entfernte Kategorien bleiben an der Dokumentzeile als frühere Zuordnung sichtbar. Wer ein Dokument nicht mehr lesen darf, sieht es danach nicht mehr.

Es gibt keinen Sonderfall „Posteingang“. Ein Posteingang ist eine gespeicherte Ansicht mit der Bedingung „ohne Kategorie aus Gruppe …“, zum Beispiel „10 · Zentrale Dienste“ ohne Dokumentart. Die Bedingung ist in den vorbereiteten Ansichten hinterlegt und wird mit der Ansicht gespeichert.

## Verwaltung: Benutzer, Rechte und Kategorien

Benutzer mit Administrationsrecht (in der Demo Anna) sehen in der Kopfzeile das Zahnrad **Verwaltung** mit drei Reitern:

- **Benutzer:** anlegen, bearbeiten (Name, Funktion, Administration) und löschen. Der eigene Benutzer und die letzte Administration lassen sich nicht löschen. Neue Benutzer erscheinen oben in der Rollenauswahl.
- **Rechte:** Leserechte je Benutzer und Kategorie als Matrix. Die Rechte wirken sofort auf Listen, Suche und Filter.
- **Kategorien:** Gruppen (Hauptkategorien) und Kategorien frei anlegen und umbenennen. Gleichartige Kategorien (etwa zwei „Rechnung“) lassen sich **zusammenführen**: Dokumente, Filter und Leserechte wechseln zur Zielkategorie, die alte entfällt. Löschen geht nur für Kategorien ohne Unterkategorien oder Dokumente.

Wie alles andere gelten die Änderungen nur im aktuellen Durchlauf; „Demo neu starten“ und Neuladen stellen den Ausgangszustand wieder her.

## Prüfungen und Veröffentlichung

Automatisierte Edge-Prüfungen bei **1920 × 1080**, **1366 × 768** und mobiler Breite (390 px) mit offenem und geschlossenem Panel (Kopfzeile, Menü, Tastatur, automatische ODER/UND-Kombination, Kontextsuche, Gruppieren, Speichern und Wiederöffnen, Verwaltung) sowie: beide Vorführszenen, Rechteentzug, manuelle Rollenwechsel, zwei unabhängige ODER-Gruppen mit UND-Verknüpfung, nachträgliches Zusammenziehen und Trennen, Bedienung über Schaltflächen, gespeicherte Ansichten, Volltextsuche im Inhalt, Schrank-Menü, kompakte Zeilen, Hinzufügen, Weitergabe und Kategorisierung lokaler Dokumente sowie Zurücksetzen. Screenshots von Startseite, Filtereditor und beiden Szenen visuell geprüft. Reduzierte Bewegung, PDF-Dateiverweise, HTML-Ersatz, eigene Schränke und statisches Hosting unter `/dms/` ebenfalls geprüft. Keine externen Laufzeitrequests und keine JavaScript-Laufzeitfehler in diesen Prüfungen.

Die Bildschirmprüfungen verwenden emulierte Browsergrößen, keine zwei physischen Geräte. Der optionale Regressionstest liegt unter `tests/browser.cjs` und benötigt Playwright sowie Edge; diese werden für die Demo selbst nicht benötigt. Optional kann `PLAYWRIGHT_MODULE` auf die vorhandene Playwright-Installation zeigen.

Für GitHub Pages die Projektdateien in ein öffentliches Repository auf Branch `main` übernehmen und unter **Settings → Pages → Source** „GitHub Actions“ auswählen. Der vorhandene Workflow veröffentlicht bei jedem Push auf `main` unter `https://<konto>.github.io/<repository>/`. Relative Pfade einschließlich `data.js` und PDFs funktionieren auch unter dem Projektpfad.

**Offen:** In diesem Ordner ist noch kein GitHub-Remote eingerichtet. Die tatsächliche Veröffentlichung und Live-Prüfung benötigen Repository-Ziel und authentifizierten GitHub-Zugang.
