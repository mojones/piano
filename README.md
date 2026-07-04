# Piano Note Listener

A minimal mobile-friendly single-page web app that listens to the microphone, detects the pitch of a piano note, shows the nearest note name, and displays it on a treble stave.

Libraries used:

- `pitchy` for microphone pitch detection
- `@tonaljs/midi` for frequency-to-note conversion
- `vexflow` for stave/music notation rendering
- `vite` for development/build

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite.

Microphone access requires HTTPS, except on localhost.

## Build

```bash
npm run build
```

## Test

```bash
npm test
```
