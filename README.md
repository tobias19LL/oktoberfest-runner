# Wiesn Rush – Oktoberfest Runner

Ein abhängigkeitsfreier Endless Runner für den Browser. Du rennst über drei Spuren durch die Wiesn, springst über rollende Bierfässer und sammelst Maßkrüge. Mit steigender Strecke werden die Fässer schneller und ab 120 Metern erscheinen auch doppelte Fass-Reihen.

## Starten

Voraussetzungen: ein aktueller Browser und Python 3.

```bash
npm start
```

Danach [http://127.0.0.1:8080](http://127.0.0.1:8080) öffnen. Es sind keine Installationen oder externen Assets nötig.

Alternativ funktioniert jeder statische Webserver im Repository-Verzeichnis.

## Steuerung

| Aktion | Tastatur | Touch |
| --- | --- | --- |
| Spur wechseln | `←` `→` oder `A` `D` | Horizontal wischen |
| Springen | `↑`, `W` oder `Leertaste` | Nach oben wischen |
| Schneller landen | `↓` oder `S` | Nach unten wischen |
| Pause | `Esc` oder `P` | Pause-Button |
| Starten / neu starten | `Enter` | Button |

## Leben und Spezial-Maße

- Du startest mit einem Leben und kannst maximal drei Leben besitzen.
- Goldene Spezial-Maßkrüge erscheinen erstmals nach acht Sekunden und danach alle 20 Sekunden.
- Unter drei Leben geben sie ein Extraleben. Bei drei Leben aktivieren sie stattdessen den Magneten für fünf Sekunden.
- Der Magnet sammelt normale und spezielle Maßkrüge auf allen Spuren ein, sobald sie die Spielerhöhe erreichen. Bierfässer werden nicht angezogen.
- Ein nicht tödlicher Fass-Treffer kostet ein Leben und gibt anschließend 1,5 Sekunden Unverwundbarkeit.

Der Highscore und die Sound-Einstellung werden lokal im Browser gespeichert. Die Musik und Soundeffekte werden mit der Web Audio API erzeugt.

## Tests und Checks

```bash
npm test
npm run check
```

Die Tests decken Spurwechsel, Sprung und Fast Fall, Pause, Maßkrug-Sammlung, Fass-Kollisionen, Leben, Spezial-Maßkrüge, Magnetdauer und spurübergreifende Sammlung, sichere Ausweichspuren, Tempolimit und große Frame-Deltas ab.

## Projektstruktur

- `index.html` – zugängliche Spieloberfläche und Overlays
- `styles.css` – responsives Oktoberfest-Design
- `src/core.js` – unabhängige Spiellogik und Kollisionen
- `src/renderer.js` – Canvas-Grafik und pseudo-3D-Projektion
- `src/audio.js` – generative Musik und Soundeffekte
- `src/game.js` – Eingaben, Spielzustände, HUD und Highscore
- `test/core.test.js` – automatisierte Tests der Spiellogik
