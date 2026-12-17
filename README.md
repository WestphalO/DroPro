# DroPro – Drohnen programmieren

Blockbasierte Programmierumgebung für **Tello EDU**-Drohnen (und die normale Tello), mit 3D-Simulator,
Live-Video, Missionpads, Schwarmflug und Python-Ansicht.

> Funktioniert mit Tello EDU. Kein offizielles Produkt von DJI oder Ryze.

## Starten

1. Einmalig **Node.js** (LTS) von https://nodejs.org installieren.
2. **Windows:** `start-windows.bat` doppelklicken. **Mac:** `start-mac.command` doppelklicken
   (beim ersten Mal: Rechtsklick → Öffnen).
3. Der Browser öffnet `http://localhost:8080`. Das schwarze Fenster offen lassen, solange DroPro läuft.

Nur üben? Der **Simulator** braucht keine Drohne, er läuft im selben Fenster.

## Startbildschirm

Nach dem Öffnen erscheint der Startbildschirm mit vier Bereichen:

- **Verbinden**: Simulator oder echte Drohne wählen, WLAN- und Schwarm-Einrichtung
- **Fliegen**: Drohne mit zwei Joysticks (oder Tastatur: W/S/A/D und Pfeiltasten, Leertaste = Abheben/Landen) selbst steuern
- **Programmieren**: die Block-Umgebung
- **Anleitung**: Schritt-für-Schritt-Hilfe für Kinder und Lehrkräfte

Mit ⌂ oben links kommt man jederzeit zurück.

**Mediathek:** Fotos (📸) und Videoaufnahmen (⏺) aus dem Flug landen sofort in der Mediathek, die beim Fliegen, beim
Programmieren und auf dem Startbildschirm erreichbar ist. Zusätzlich speichert die Bridge jede Datei im Ordner
`DroPro-Medien` neben `server.js`; der Knopf „Ordner auf dem Rechner öffnen“ öffnet ihn.

## Mit einer echten Drohne fliegen

1. Drohne einschalten, den Rechner mit ihrem WLAN (`TELLO-…` bzw. `RMTT-…`) verbinden.
2. In DroPro auf **Verbinden → Echte Drohne** tippen. DroPro verbindet sich mit `192.168.10.1`.
3. Programm bauen, **▶ Start** drücken.

**Notaus** schaltet die Motoren sofort aus (die Drohne fällt!). **Landen** landet alle Drohnen.
Fehlermeldungen der Drohne erscheinen übersetzt im Protokoll und am Block, der sie ausgelöst hat.

## Schwarm (mehrere Tello EDU)

1. Jede Drohne einzeln verbinden und unter **Verbinden → Schwarm → „Drohne 1 mit Router verbinden“** WLAN-Name und Passwort
   eines Routers eintragen (nur Buchstaben, Zahlen, `- _ .`). Die Drohne startet neu und meldet sich am Router an.
2. Im Router die IP-Adressen der Drohnen nachsehen und in DroPro eintragen (Zeile 1 = Drohne 1 usw.).
3. Rechner mit demselben Router verbinden, **Verbinden** drücken. Blöcke „mit Drohne …“ und „gleichzeitig“ nutzen.

Zurück in den Einzelmodus: Einschaltknopf der Drohne etwa 5 Sekunden gedrückt halten.

## Tablets (iPad)

Läuft DroPro auf einem Laptop, zeigt das schwarze Fenster eine Adresse wie `http://192.168.1.20:8080`.
Tablets im selben Netz können sie im Browser öffnen und programmieren. Hinweis: Das Live-Video funktioniert aus
Sicherheitsgründen der Browser nur auf dem Laptop selbst (`localhost`).

## Was steckt drin

| Datei | Aufgabe |
|---|---|
| `server.js` | Bridge: übersetzt zwischen Browser (HTTP) und Drohne (UDP 8889/8890/11111). Keine Zusatzpakete nötig. |
| `public/js/blocks.js` | Alle Blöcke, Übersetzung in JavaScript (Ausführung) und Python (djitellopy). |
| `public/js/sim.js` | 3D-Simulator mit Raum, Wänden, Missionpads 1–4, Akku, Abstürzen. |
| `public/js/video.js` | Live-Video: H.264 wird im Browser per WebCodecs dekodiert. |
| `public/js/media.js` | Mediathek (IndexedDB) und Videoaufnahme. |
| `public/js/app.js` | Oberfläche, Programmausführung, Verbindung. |

Simulator und echte Drohne verstehen dieselben Textbefehle (Tello SDK), deshalb verhält sich ein Programm in beiden gleich.

## Lizenzen

DroPro nutzt [Blockly](https://github.com/google/blockly) (Apache-2.0) und [three.js](https://threejs.org) (MIT);
die Lizenztexte liegen unter `public/vendor/`.
