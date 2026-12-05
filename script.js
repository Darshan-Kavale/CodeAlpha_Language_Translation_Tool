/* Lingua AI – translation app (vanilla JS). API: MyMemory (no secret key needed). */
"use strict";

const API_URL = "https://api.mymemory.translated.net/get";
const CONTACT_EMAIL = ""; // Optional: a real email raises the free limit from 5,000 to 50,000 chars/day. It is not a secret.
const MAX_CHARS = 2000, CHUNK_BYTES = 450, TIMEOUT_MS = 10000, MAX_HISTORY = 20;

const LANGS = [
  { code: "en", name: "English", voice: "en-US" }, { code: "kn", name: "Kannada", voice: "kn-IN" },
  { code: "hi", name: "Hindi", voice: "hi-IN" },   { code: "ta", name: "Tamil", voice: "ta-IN" },
  { code: "te", name: "Telugu", voice: "te-IN" },  { code: "ml", name: "Malayalam", voice: "ml-IN" },
  { code: "fr", name: "French", voice: "fr-FR" },  { code: "es", name: "Spanish", voice: "es-ES" },
  { code: "de", name: "German", voice: "de-DE" },  { code: "it", name: "Italian", voice: "it-IT" },
];
const $ = (id) => document.getElementById(id);
const langOf = (code) => LANGS.find((l) => l.code === code);
let busy = false, lastTranslation = "", recognition = null;

/* ---------- helpers ---------- */
function toast(msg, type = "info") {
  const t = $("toast");
  t.textContent = msg; t.className = `toast show ${type}`;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.className = "toast"), 3500);
}
function el(tag, props = {}, ...kids) { // safe DOM builder: uses textContent, never innerHTML
  const e = Object.assign(document.createElement(tag), props);
  kids.forEach((k) => e.append(k));
  return e;
}
const bytes = (s) => new TextEncoder().encode(s).length;

/* ---------- theme ---------- */
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $("themeBtn").textContent = t === "dark" ? "🌙" : "☀️";
  try { localStorage.setItem("lingua_theme", t); } catch {}
}

/* ---------- translation ---------- */
// MyMemory accepts max 500 bytes per request, so split text into sentence-based chunks.
function splitIntoChunks(text) {
  const sentences = text.match(/[^.!?।\n]+[.!?।]*\s*/g) || [text];
  const chunks = []; let cur = "";
  const push = () => { if (cur.trim()) chunks.push(cur.trim()); cur = ""; };
  for (const s of sentences) {
    if (bytes(cur + s) <= CHUNK_BYTES) { cur += s; continue; }
    push();
    if (bytes(s) <= CHUNK_BYTES) { cur = s; continue; }
    for (const word of s.split(/\s+/)) { // very long sentence: split by words
      if (bytes(cur + " " + word) > CHUNK_BYTES) push();
      cur += (cur ? " " : "") + word;
    }
  }
  push();
  return chunks;
}

async function translateChunk(text, src, tgt) {
  const params = new URLSearchParams({ q: text, langpair: `${src}|${tgt}` });
  if (CONTACT_EMAIL) params.set("de", CONTACT_EMAIL);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try { res = await fetch(`${API_URL}?${params}`, { signal: ctrl.signal }); }
  catch (e) { throw new Error(e.name === "AbortError" ? "The request timed out. Please try again." : "Network error. Check your internet connection."); }
  finally { clearTimeout(timer); }
  if (res.status === 429) throw new Error("Rate limit reached. Please wait a bit and try again.");
  if (!res.ok) throw new Error(`Translation service error (HTTP ${res.status}).`);
  let data;
  try { data = await res.json(); } catch { throw new Error("The service returned an invalid response."); }
  const out = data && data.responseData && data.responseData.translatedText;
  // MyMemory can answer HTTP 200 while putting an error message in translatedText, so check every field.
  if (Number(data.responseStatus) === 429 || /ALL AVAILABLE FREE TRANSLATIONS/i.test(out || ""))
    throw new Error("Daily free translation limit reached. Try again tomorrow or add an email in script.js.");
  if (Number(data.responseStatus) !== 200 || typeof out !== "string" || !out.trim() || /^(MYMEMORY WARNING|QUERY LENGTH|INVALID|PLEASE SELECT)/i.test(out))
    throw new Error(data.responseDetails || "The service could not translate this text.");
  return out;
}

async function handleTranslate() {
  if (busy) return; // prevent duplicate requests
  const text = $("input").value.trim(), src = $("srcLang").value, tgt = $("tgtLang").value;
  if (!text) return toast("Please enter some text first.", "error");
  if (text.length > MAX_CHARS) return toast(`Text is too long (max ${MAX_CHARS} characters).`, "error");
  if (!langOf(src) || !langOf(tgt)) return toast("Unsupported language selected.", "error");
  if (src === tgt) return toast("Source and target languages are the same.", "error");
  setBusy(true);
  try {
    const parts = [];
    for (const chunk of splitIntoChunks(text)) parts.push(await translateChunk(chunk, src, tgt));
    lastTranslation = parts.join(" ");
    showResult(lastTranslation);
    addHistory({ src, tgt, original: text, translated: lastTranslation });
    toast("Translation complete.", "ok");
  } catch (e) {
    toast(e.message, "error"); // shown as an error, never as a translation
  } finally { setBusy(false); }
}
function setBusy(on) {
  busy = on; $("translateBtn").disabled = on;
  document.querySelector(".spin").hidden = !on;
  $("btnText").textContent = on ? "Translating…" : "Translate";
}
function showResult(text) {
  const o = $("output"); o.textContent = text; o.classList.remove("muted");
}
function clearResult() {
  lastTranslation = ""; const o = $("output");
  o.textContent = "Your translation will appear here."; o.classList.add("muted");
}

/* ---------- input, swap, copy ---------- */
function updateCounter() { $("counter").textContent = `${$("input").value.length} / ${MAX_CHARS}`; }
function swapLanguages() {
  const s = $("srcLang"), t = $("tgtLang"), oldSrc = s.value;
  s.value = t.value; t.value = oldSrc;
  if (lastTranslation) { $("input").value = lastTranslation; clearResult(); updateCounter(); }
}
async function copyResult() {
  if (!lastTranslation) return toast("Nothing to copy yet.", "error");
  try { await navigator.clipboard.writeText(lastTranslation); toast("Copied to clipboard.", "ok"); }
  catch { toast("Could not copy. Select the text and press Ctrl+C.", "error"); }
}

/* ---------- text-to-speech & speech input ---------- */
 
async function speak(text, code) {
    if (!text || !text.trim()) {
        return toast("There is no text to read.", "error");
    }

    if (!("speechSynthesis" in window)) {
        return toast("Text-to-speech is not supported in this browser.", "error");
    }

    const synth = window.speechSynthesis;
    synth.cancel();

    // Wait briefly for browser voices to load
    let voices = synth.getVoices();

    if (!voices.length) {
        await new Promise(resolve => {
            const timeout = setTimeout(resolve, 1500);
            synth.addEventListener("voiceschanged", () => {
                clearTimeout(timeout);
                resolve();
            }, { once: true });
        });

        voices = synth.getVoices();
    }

    const language = langOf(code);

    if (!language) {
        return toast("Unsupported speech language.", "error");
    }

    // Find a voice matching the selected language
    const voice = voices.find(v =>
        v.lang.toLowerCase() === language.voice.toLowerCase()
    ) || voices.find(v =>
        v.lang.toLowerCase().startsWith(code.toLowerCase())
    );

    if (!voice) {
        return toast(
            `No ${language.name} voice is installed on your device.`,
            "error"
        );
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.9;
    utterance.pitch = 1;

     
utterance.onerror = (event) => {
    if (
        event.error === "interrupted" ||
        event.error === "canceled"
    ) {
        return;
    }

    toast(`Speech error: ${event.error}`, "error");
};

    synth.speak(utterance);
}

function toggleMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("Speech input is not supported here. Try Chrome or Edge.", "error");
  const btn = $("micBtn");
  if (recognition) { recognition.stop(); return; }
  recognition = new SR(); recognition.lang = langOf($("srcLang").value).voice;
  recognition.onstart = () => { btn.classList.add("rec"); toast("Listening… speak now."); };
  recognition.onresult = (e) => {
    const box = $("input"), heard = e.results[0][0].transcript;
    box.value = (box.value ? box.value + " " : "") + heard; updateCounter();
  };
  recognition.onerror = (e) => toast(["not-allowed", "service-not-allowed"].includes(e.error) ? "Microphone permission was denied." : `Speech input error: ${e.error}`, "error");
  recognition.onend = () => { btn.classList.remove("rec"); recognition = null; };
  recognition.start();
}

/* ---------- history (localStorage) ---------- */
const loadHistory = () => { try { return JSON.parse(localStorage.getItem("lingua_history")) || []; } catch { return []; } };
function saveHistory(list) { try { localStorage.setItem("lingua_history", JSON.stringify(list)); } catch { toast("Could not save history.", "error"); } }
function addHistory(item) {
  const list = loadHistory().filter((h) => !(h.original === item.original && h.src === item.src && h.tgt === item.tgt));
  list.unshift({ ...item, id: Date.now() });
  saveHistory(list.slice(0, MAX_HISTORY)); renderHistory();
}
function renderHistory() {
  const ul = $("histList"), list = loadHistory();
  ul.replaceChildren();
  if (!list.length) return ul.append(el("li", { className: "empty", textContent: "No translations yet." }));
  list.forEach((h) => {
    const reuse = el("button", { className: "icon-btn", textContent: "↺", title: "Reuse", ariaLabel: "Reuse translation" });
    reuse.onclick = () => {
      $("srcLang").value = h.src; $("tgtLang").value = h.tgt; $("input").value = h.original;
      lastTranslation = h.translated; showResult(h.translated); updateCounter();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const del = el("button", { className: "icon-btn", textContent: "🗑", title: "Delete", ariaLabel: "Delete entry" });
    del.onclick = () => { saveHistory(loadHistory().filter((x) => x.id !== h.id)); renderHistory(); };
    ul.append(el("li", {},
      el("div", { className: "t" },
        el("small", { textContent: `${langOf(h.src)?.name} → ${langOf(h.tgt)?.name}` }),
        el("p", { textContent: h.original }), el("p", { className: "muted", textContent: h.translated })),
      el("div", { className: "btns" }, reuse, del)));
  });
}

/* ---------- init ---------- */
function init() {
  LANGS.forEach((l) => {
    $("srcLang").append(new Option(l.name, l.code)); $("tgtLang").append(new Option(l.name, l.code));
    $("langGrid").append(el("div", { textContent: `${l.name} (${l.code})` }));
  });
  $("srcLang").value = "en"; $("tgtLang").value = "kn";
  let theme = "dark"; try { theme = localStorage.getItem("lingua_theme") || theme; } catch {}
  setTheme(theme);
  $("year").textContent = new Date().getFullYear();
  $("themeBtn").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  $("translateBtn").onclick = handleTranslate;
  $("swapBtn").onclick = swapLanguages;
  $("copyBtn").onclick = copyResult;
  $("clearIn").onclick = () => { $("input").value = ""; updateCounter(); $("input").focus(); };
  $("clearOut").onclick = clearResult;
  $("micBtn").onclick = toggleMic;
  $("listenSrc").onclick = () => speak($("input").value.trim(), $("srcLang").value);
  $("listenTgt").onclick = () => speak(lastTranslation, $("tgtLang").value);
  $("clearHist").onclick = () => { if (loadHistory().length && confirm("Delete all history?")) { saveHistory([]); renderHistory(); } };
  $("input").addEventListener("input", updateCounter);
  $("input").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleTranslate(); });
  if ("speechSynthesis" in window) speechSynthesis.getVoices();
  renderHistory();
}
init();
