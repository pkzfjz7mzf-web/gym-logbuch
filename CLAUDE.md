# Gym-Logbuch: Arbeitsweise

Aarons persönliche Trainings-Web-App (Einheit A/B, Progressionsvorschläge, RIR, Pausen-Timer). Texte auf Deutsch, Schweizer Schreibweise (ss statt ß).

## Wo was liegt
- **Live:** https://pkzfjz7mzf-web.github.io/gym-logbuch/ (GitHub Pages aus `main`, Root). Aaron nutzt sie als Home-Bildschirm-App auf dem iPhone.
- **App:** alles in `index.html`. `sw.js` (Offline-Start), `manifest.webmanifest`, `config.js` (Supabase-URL und Publishable key, öffentlich gedacht).
- **Daten:** Supabase-Projekt `acrascmdypdhriuoqobr`. Tabellen `sessions` und `settings` speichern JSON-Dokumente in derselben Form wie die App. Auswertungen: Views `v_einheiten`, `v_saetze`, Tabelle `exercises`. Schema in `supabase-setup.sql` (mehrfach ausführbar). Zugriff nur fürs eigene Konto (RLS).
- **In die Datenbank kommt nur, was Aaron selbst erzeugt** und bei einem Löschen der App verloren ginge: Trainings, Gewichte, Pläne, Profil, Einstellungen (Tabellen `sessions`, `settings`). Was mit der App ausgeliefert wird (Übungskatalog, Erklärungen, Regeln), gehört in den Code. Grundsatz von Aaron, 23.11.2026.
- Die Tabelle `exercises` (Kopie des Katalogs für `v_saetze`) wird seit 1.5 nicht mehr nachgeführt. Neue Übungen brauchen kein SQL. Kürzel in den Daten über `EX` in `index.html` übersetzen.
- **Datenstruktur nur abwärtskompatibel ändern.** Aaron will so wenig manuelles SQL wie möglich.

## Geteiltes Supabase-Projekt (Aaron, 23.12.2026)
BudgetBuddy nutzt dasselbe Supabase-Projekt und dieselbe Web-Adresse wie das Gym-Logbuch.
- **Gym-Logbuch:** Tabellen ohne Präfix (`sessions`, `settings`, `exercises`, `heartbeat`), die Views `v_einheiten` und `v_saetze` und die Funktion `keepalive`.
- **BudgetBuddy:** alles mit Präfix `bb_`. Nie ändern, löschen oder in SQL-Skripten anfassen. Keine Befehle, die das ganze Schema `public` treffen (z.B. `drop schema`, `on all tables in schema public`).
- **Neue Apps** bekommen ein eigenes Präfix.
- **Browser-Speicher:** Beide Apps laufen unter `pkzfjz7mzf-web.github.io` und teilen ihn sich. `sw.js` löscht beim `activate` nur Caches mit Präfix `gym-logbuch-`. Cache-Namen behalten dieses Präfix.
- **localStorage:** Schlüssel bleiben bei `gymlog.…`, BudgetBuddy nutzt `budgetbuddy.…`. Nie `localStorage.clear()`.
- **Abmelden:** immer `signOut({scope:'local'})`. Der Standard `global` beendet alle Sitzungen des Kontos, auch die der anderen App.

## Ablauf für Änderungen (so von Aaron gewünscht)
1. Änderung in `index.html` machen.
2. Testversion bauen und ins Test-Artefakt publizieren:
   `python3 tools/build-preview.py <scratchpad>/gym-logbuch-test.html`, dann Artifact publish mit `url` https://claude.ai/artifact/X3JDphg1sVRjPn6FRPhGoV. Gleicher Code wie live, nur mit Demo-Datenbank (`tools/preview-mock.js`).
   **Direkt nach jedem Publizieren committen und auf `test` pushen** (inkl. `tools/test-build.json`). Sonst existiert die Arbeit nur im Artefakt. Am 9.11. ist genau das passiert, der Stand musste aus dem Artefakt rekonstruiert werden.
3. Aaron kommentiert im Artefakt. Kommentare mit ArtifactComments lesen und umsetzen, neu publizieren.
4. **Erst nach Aarons Freigabe live:** `python3 tools/test_app.py` muss komplett OK sein, dann `test` per Fast-Forward in `main` übernehmen und pushen. Pages veröffentlicht in 1–2 Minuten. Prüfen über die Actions-Runs (`pages build and deployment` auf dem neuen Commit).
5. Unfertige Arbeit zwischendurch auf Branch `test` pushen. Der Container ist flüchtig.

## Coach-Projekt (10.–16.11.2026)
- Plan in `docs/coach/PLAN.md`, Stand in `docs/coach/STATUS.md`. **Jede Session liest zuerst STATUS.md und macht dort weiter.**
- Limit-sicher arbeiten (von Aaron verlangt, gilt besonders mit Fable): kleine Pakete, nach jedem Paket committen, auf `test` pushen und STATUS.md nachführen. Grosse Dateien stückweise schreiben und zwischendurch sichern.
- Aaron sagt an, wenn er zu Fable wechselt oder davon weg.
- **Übungen nur mit Technikquelle (Aaron, 23.11.):** Jede Übung im Coach-Katalog braucht eine Erklärung mit Quelle in `coach/explain.js`. Übungen ohne Quelle bekommen in `EX` `retired:true` und fliegen aus `coach/catalog.js`, bleiben aber in `EX` für den Verlauf.
- **Normale Übungen (Aaron, 23.12.):** Keine speziellen Übungen, die im vollen Gym unangenehm sind, ausser sie haben einen Mehrwert, der im Plan steht. Liste `SPECIAL` in `coach/engine.js`. Mobility gehört in die Routine für zuhause, nicht in die Gym-Einheit.
- **Evidenz-Pflicht (von Aaron verlangt, 13.11.):** Alles Sportliche (Regeln, Zahlen, Coach-Aussagen) kommt aus Studien, keine eigenen Faustregeln. Register in `docs/coach/evidenz.md` führen: Quelle vorher lesen, Regel als belegt, abgeleitet oder offen eintragen. Offenes darf nicht als Coach-Aussage in die App.

## Versionen und Rollback
- **Die Versionsnummer zählt nur einmal pro Release hoch, nicht pro Änderung.** Mit der ersten Änderung nach einem Release `APP_VERSION` in `index.html` auf die nächste Nummer setzen (z.B. 1.4 → 1.5) und oben in `CHANGELOG` einen Eintrag mit `date: null` anlegen. Alle weiteren Änderungen bis zum Release kommen in diesen einen Eintrag, kurz und aus Aarons Sicht. Beim Release nur das Datum setzen.
- **Testversionen** heissen «<APP_VERSION> Test n», z.B. «1.5 Test 2». `tools/build-preview.py` zählt n automatisch (`tools/test-build.json`: +1 bei jeder Änderung an `index.html`, Neustart bei 1 mit neuer Version) und zeigt es im Test-Band und in den Einstellungen. Gleicher Stand wie live: «Stand wie live». Der Build bricht ab, wenn `index.html` von live abweicht, `APP_VERSION` aber noch die Live-Nummer hat.
- Die Versionsnummern von claude.ai beim Test-Artefakt (Version 9, 10 …) sind nur der Speicherverlauf der Testseite, nicht die App-Version.
- Die echte App zeigt nach einem Release einmal pro Gerät «Was ist neu», alle Versionen unter Einstellungen. `tools/test_app.py` liest die Nummer selbst aus `index.html`.
- Versionen bisher: 1.0 = `713505e`, 1.1 = `7e04ebe`, 1.2 = `b67c662`, 1.3 = `e2edfc2`, 1.4 = `6687455`, 1.5 = `a78e088`, 1.6 = `9e5e439`, 1.7 = `a6cddad`, 1.8 = `67d96b9`, 1.9 = `7711c0f`. Neue Versionen hier nachtragen. Tags lassen sich aus der Session nicht pushen (403).
- Rollback: alten Stand der App-Dateien holen (`git checkout <commit> -- index.html sw.js manifest.webmanifest icons`), als neuen Commit «Rollback auf Version x» in `main` pushen. Kein Force-Push. Weil die Datenstruktur nur abwärtskompatibel wächst, kann die ältere Version die Daten weiter lesen.
- Datenbank: Der Gratis-Tarif von Supabase hat keine automatischen Backups. Sicherung über den CSV-Export in der App.

## Technische Hinweise
- Service Worker: `index.html` und `config.js` network-first, `fonts/`, `icons/`, `vendor/` cache-first. Bei Änderungen an diesen Dateien `CACHE` in `sw.js` hochzählen.
- `.github/workflows/keepalive.yml` pingt Supabase täglich (verhindert Pausieren im Gratis-Tarif) und prüft, dass ohne Login nichts lesbar ist. Manuell starten: `POST /repos/pkzfjz7mzf-web/gym-logbuch/actions/workflows/keepalive.yml/dispatches` mit `Content-Type: application/json` und `{"ref":"main"}`.
- Aus der Claude-Session nicht erreichbar: supabase.co und github.io. Pages-Einstellungen per API gesperrt.
- In der Testumgebung nicht prüfbar: echtes Supabase, Offline-Betrieb, CSV-Export, Home-Bildschirm. Dafür `tools/test_app.py`.
- Commits mit Autor `Claude <noreply@anthropic.com>`.
