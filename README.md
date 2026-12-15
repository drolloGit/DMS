# registratur · DMS-Demo

## Start

`index.html` direkt im Browser öffnen. HTML, CSS, JavaScript und Muster-PDFs funktionieren offline, ohne Installation, Build, Anmeldung oder Backend. Den vollständigen Ordner einschließlich `data.js` und `assets/pdfs` weitergeben.

Die Startseite bietet Volltextsuche und vier vorbereitete Aktenschränke mit insgesamt 42 fiktiven Dokumenten. Ein Klick auf einen Schrank oder eine seiner Ansichten öffnet ihn und nimmt ihn ins linke Menü auf. Das X am Schrank entfernt nur den Menüeintrag. Der Schrank bleibt auf der Startseite erhalten.

Die Vorführung startet automatisch: Startseite, gespeicherte Suche mit Rechteentzug, danach Weitergabe von Anna an Ben und Kategorisierung. „Anhalten“ oder eine manuelle Aktion pausiert die Vorführung. Beim eigenen Erkunden wird der Vorführbereich kompakt. „Demo neu starten“, Neuladen und Neustart der Vorführung stellen sämtliche Ausgangsdaten, Ansichten und Rechte wieder her.

Optional über HTTP starten: `python -m http.server 8080`, dann `http://localhost:8080` öffnen.

## Filtern und Dokumente bedienen

- Erste Kategorie anklicken oder in den Filterbereich ziehen. Eine weitere Kategorie auf einen bestehenden Filter ziehen: gemeinsame **ODER-Gruppe**. Die gemeinsame Umrandung und „ODER“ machen die Verbindung sichtbar.
- Eine Kategorie daneben, in einen UND-Zwischenraum oder auf „＋ UND-Gruppe“ ziehen: eigene Gruppe, mit den anderen Gruppen durch **UND** verknüpft. Beispiel: `21 · Finanzen UND (Rechnungen ODER Verträge) UND (IT & Digitalisierung ODER Gebäude & Räume)`.
- Bereits ausgewählte Kriterien lassen sich nachträglich zusammenziehen oder wieder trennen. Leere Gruppen verschwinden; identische Kategorien innerhalb derselben Gruppe werden nicht doppelt angelegt. Alternativ per „＋ ODER“ beziehungsweise „＋ UND-Gruppe“ und Auswahldialog arbeiten.
- X am Kriterium entfernt nur den Suchfilter. „Ansicht speichern“ erhält die gesamte Gruppenstruktur, Suchtext und Treffergruppierung. Anderer Name oder anderer Schrank legt eine weitere Ansicht an; gleicher Name im bisherigen Schrank aktualisiert die aktuelle Ansicht.
- Oberste Kategorieebenen sind **Organisation**, **Dokumentart** und **Themen**. Darunter liegen beispielsweise „21 · Finanzen“, „Rechnungen“ und „Beschaffung“. Eine Oberkategorie als Filter umfasst ihre lesbaren Unterkategorien. Die ehemalige Bezeichnung „Amt“ entfällt in der Oberfläche.
- „Gruppieren“ gliedert die Treffer nach einer Kategorieebene und ändert die Filterlogik nicht. Das X daneben entfernt diese Treffergruppierung.
- Die kompakte Liste nutzt die gesamte Breite. Titel, Kategorien, Dateityp und Datum stehen in eigenen Spalten. Titel anklicken öffnet die Dokumentansicht als Dialog, ohne seitliche Vorschau. Die drei Punkte öffnen die Zeilenaktionen. PDFs sind aus dem Dialog separat aufrufbar.

## Rollen, Suche und lokale Dokumente

Anna und Ben teilen denselben Bearbeitungsstand im Browser-Tab. Oben auf den Namen klicken, um die Perspektive zu wechseln. Die Leserechte gelten unabhängig von der Filterlogik: Organisationsrecht und ein passendes Leserecht für die Dokumentart werden gemeinsam geprüft. Bei Dokumenten ohne Dokumentart greifen die vorbereiteten Themenrechte beziehungsweise der Posteingang. Ein ODER-Filter oder das Entfernen der Organisationskategorie erweitert keine Rechte.

Entzogene Inhaltskriterien bleiben mit Ausrufezeichen und Tooltip in ihren Gruppen sichtbar und werden bei der Suche übersprungen. Eine dadurch vollständig inaktive Gruppe schränkt die Treffer nicht mehr ein. Bereichsfremde Organisationskriterien bleiben wirksam; sie geben keinen Zugriff auf die Dokumente dieses Bereichs.

Die Volltextsuche durchsucht hinterlegte Dokumenttexte, Titel, Aktenzeichen, Absender, Dateinamen, Dateityp und lesbare Kategorien. Mehrere Wörter müssen alle vorkommen; Großschreibung und Umlaute werden tolerant behandelt. Startseitensuche gilt für alle lesbaren Dokumente; „Als Ansicht weiterfiltern“ übernimmt sie in den Filtereditor. **PDF-Anhänge werden nicht automatisch ausgelesen**: Bei neu hinzugefügten PDFs ist der separat eingegebene Dokumenttext durchsuchbar. Die Beispieldokumente haben vorbereitete Textinhalte.

„Dokument hinzufügen“ legt ein lokales Dokument mit HTML-Textansicht an. Optional ein PDF bis 20 MB anhängen. Die Liste zeigt bei einem PDF-Anhang PDF, andernfalls HTML als Dateityp. Es gibt keinen Upload und keine dauerhafte Speicherung. Bei einem ungeeigneten oder nicht übernehmbaren Anhang bleibt das Dokument als HTML erhalten. Neuladen und Neustart entfernen lokale Dokumente und Dateiverweise. Eingegebene HTML-Tags werden als Text dargestellt.

Beim Verschieben wechselt die Organisationskategorie. Allgemeine Kategorien bleiben erhalten. Nur im bisherigen Bereich gültige Kategorien wie „Beschaffung“ werden entfernt oder durch eine Zielkategorie ersetzt; die frühere Zuordnung bleibt an der Dokumentzeile sichtbar. Ohne weitere Kategorie erscheint das Dokument in Bens Posteingang. Nach der Kategorisierung bleibt es unter „Alle Dokumente · 10“ auffindbar.

## Verwaltung: Benutzer, Rechte und Kategorien

Benutzer mit Administrationsrecht (in der Demo Anna) sehen links den Eintrag **Verwaltung** mit drei Reitern:

- **Benutzer:** anlegen, bearbeiten (Name, Funktion, Organisation, Administration) und löschen. Der eigene Benutzer und die letzte Administration lassen sich nicht löschen. Neue Benutzer erscheinen oben in der Rollenauswahl.
- **Rechte:** Leserechte je Benutzer und Kategorie als Matrix. Das Recht auf die eigene Organisation ist fest. Die Rechte wirken sofort auf Listen, Suche und Filter.
- **Kategorien:** Haupt- und Unterkategorien anlegen (bei Unterkategorien optional nur für eine Organisation gültig) und umbenennen. Löschen geht nur für Kategorien ohne Unterkategorien, Dokumente, zugeordnete Benutzer oder davon abhängige Kategorien; Leserechte und Filterkriterien dazu entfallen.

Wie alles andere gelten die Änderungen nur im aktuellen Durchlauf; „Demo neu starten“ und Neuladen stellen den Ausgangszustand wieder her.

## Prüfungen und Veröffentlichung

Automatisierte Edge-Prüfungen bei **1920 × 1080** und **1366 × 768**: beide Vorführszenen, Rechteentzug, manuelle Rollenwechsel, zwei unabhängige ODER-Gruppen mit UND-Verknüpfung, nachträgliches Zusammenziehen und Trennen, Bedienung über Schaltflächen, gespeicherte Ansichten, Volltextsuche im Inhalt, Schrank-Menü, kompakte Zeilen, Hinzufügen, Weitergabe und Kategorisierung lokaler Dokumente sowie Zurücksetzen. Screenshots von Startseite, Filtereditor und beiden Szenen visuell geprüft. Reduzierte Bewegung, PDF-Dateiverweise, HTML-Ersatz, eigene Schränke und statisches Hosting unter `/dms/` ebenfalls geprüft. Keine externen Laufzeitrequests und keine JavaScript-Laufzeitfehler in diesen Prüfungen.

Die Bildschirmprüfungen verwenden emulierte Browsergrößen, keine zwei physischen Geräte. Der optionale Regressionstest liegt unter `tests/browser.cjs` und benötigt Playwright sowie Edge; diese werden für die Demo selbst nicht benötigt. Optional kann `PLAYWRIGHT_MODULE` auf die vorhandene Playwright-Installation zeigen.

Für GitHub Pages die Projektdateien in ein öffentliches Repository auf Branch `main` übernehmen und unter **Settings → Pages → Source** „GitHub Actions“ auswählen. Der vorhandene Workflow veröffentlicht bei jedem Push auf `main` unter `https://<konto>.github.io/<repository>/`. Relative Pfade einschließlich `data.js` und PDFs funktionieren auch unter dem Projektpfad.

**Offen:** In diesem Ordner ist noch kein GitHub-Remote eingerichtet. Die tatsächliche Veröffentlichung und Live-Prüfung benötigen Repository-Ziel und authentifizierten GitHub-Zugang.
