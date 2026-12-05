# Lingua AI – Smart Language Translation Tool

Developed as part of the **CodeAlpha Artificial Intelligence Internship (Task 1)**.

## Problem statement
Language differences make it hard to share information. Lingua AI gives a clean, fast way to translate text between common Indian and European languages.

## Objectives
Translate text with a real API, listen to it, speak input, keep a history, and work well on every screen size.

## Features
10 languages (English, Kannada, Hindi, Tamil, Telugu, Malayalam, French, Spanish, German, Italian) · swap languages · character counter · copy · text-to-speech · speech input · saved history (reuse/delete/clear) · dark/light theme · automatic splitting of long text · loading, error and success messages · responsive layout.

## Technology stack
HTML5, CSS3, vanilla JavaScript, MyMemory Translation API, Web Speech API, LocalStorage.

## Why no backend?
MyMemory needs **no secret API key**, so there is nothing to hide and Flask is unnecessary. The optional `CONTACT_EMAIL` in `script.js` is just an email address, not a secret. If you switch to a keyed provider (Google, Azure, DeepL), move the key into a small Flask server using environment variables. Never put it in `script.js`.

## API limits (per MyMemory docs)
- Max 500 bytes per request (the app splits text automatically).
- Anonymous: 5,000 characters/day. With a valid email in the `de` parameter: 50,000/day.
- Limits can change, so check mymemory.translated.net/doc/spec.php.

## Project structure
```
CodeAlpha_Task_1/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Run on Windows (VS Code)
1. Open the `lingua-ai` folder in VS Code.
2. Open the terminal and run `python -m http.server 8000`.
3. Visit http://localhost:8000.

(Speech input needs `localhost` or HTTPS, which this satisfies.)

## Manual tests
English→Kannada, Kannada→English, English→Hindi, Hindi→English, English→French, empty input, same languages, long text (2,000 chars), offline mode (DevTools → Network → Offline), copy, swap, both speaker buttons, microphone (Chrome/Edge), history reuse/delete/clear, theme toggle, mobile view (DevTools device toolbar).

## Screenshots
Add your own screenshots here: `![Home](screenshots/home.png)`

## Future enhancements
Auto-detect language, a Flask backend with a second provider as fallback, offline caching, document translation.
