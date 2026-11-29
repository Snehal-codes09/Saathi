// Saathi: a voice night-checklist for elders living alone (Gujarati / Hindi).
// Runs fully in the browser. No server, no API keys.

const TEXT = {
  gu: {
    code: "gu-IN", title: "સાથી",
    intro: "નમસ્તે! સૂતા પહેલાં ચાલો થોડું તપાસી લઈએ.",
    begin: "શરૂ કરો", mic: "બોલવા માટે દબાવો", listening: "બોલો, હું સાંભળું છું",
    yes: "હા", no: "ના", heard: "સંભળાયું: ",
    retry: "મને સંભળાયું નહીં. ફરી બોલો અથવા બટન દબાવો.",
    buttonsOnly: "કૃપા કરીને હા અથવા ના બટન દબાવો.",
    doIt: "કૃપા કરીને હમણાં કરી લો. હું રાહ જોઉં છું.",
    waitMsg: "કરી લો, પછી બટન દબાવો.", done: "કરી દીધું",
    progress: (i, n) => `પ્રશ્ન ${i} / ${n}`,
    end: "બધું થઈ ગયું. શુભ રાત્રિ!", share: "પરિવારને WhatsApp પર મોકલો",
    again: "ફરીથી શરૂ કરો", sos: "કટોકટી: 112 પર ફોન કરો",
    questions: ["ગેસ બંધ છે?", "દરવાજો બરાબર બંધ છે?", "બધી લાઇટ બંધ છે?", "રાતની દવા લીધી?"],
    labels: ["ગેસ બંધ", "દરવાજો બંધ", "લાઇટ બંધ", "દવા લીધી"],
  },
  hi: {
    code: "hi-IN", title: "साथी",
    intro: "नमस्ते! सोने से पहले थोड़ा जाँच लेते हैं।",
    begin: "शुरू करें", mic: "बोलने के लिए दबाएँ", listening: "बोलिए, सुन रहे हैं",
    yes: "हाँ", no: "नहीं", heard: "सुना: ",
    retry: "सुनाई नहीं दिया। फिर से बोलिए या बटन दबाइए।",
    buttonsOnly: "कृपया हाँ या नहीं बटन दबाइए।",
    doIt: "कृपया अभी कर लीजिए। हम इंतज़ार कर रहे हैं।",
    waitMsg: "कर लीजिए, फिर बटन दबाइए।", done: "कर दिया",
    progress: (i, n) => `सवाल ${i} / ${n}`,
    end: "सब हो गया। शुभ रात्रि!", share: "परिवार को WhatsApp पर भेजें",
    again: "फिर से शुरू करें", sos: "आपातकाल: 112 पर फ़ोन करें",
    questions: ["गैस बंद है?", "दरवाज़ा ठीक से बंद है?", "सारी लाइटें बंद हैं?", "रात की दवा ली?"],
    labels: ["गैस बंद", "दरवाज़ा बंद", "लाइटें बंद", "दवा ली"],
  },
};
// English labels go in the message sent to family members who read English.
const ENGLISH = ["Gas off", "Door locked", "Lights off", "Tablet taken"];

// Words that count as yes or no, in Gujarati, Hindi and English letters.
const YES_WORDS = ["હા", "હાં", "જી", "હાજી", "हाँ", "हां", "हा", "जी", "yes", "ha", "haa", "haan", "ji"];
const NO_WORDS = ["ના", "નહીં", "નથી", "नहीं", "नही", "ना", "no", "na", "nahi", "nahin"];
const MAX_TRIES = 3;

const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const state = { lang: "gu", index: 0, results: [], tries: 0, recognizer: null };
const t = () => TEXT[state.lang];

function show(screenId) {
  ["start", "ask", "wait", "end"].forEach((id) => $(id).classList.toggle("hidden", id !== screenId));
}

function applyLanguage() {
  const x = t();
  document.documentElement.lang = state.lang;
  $("title").textContent = x.title;
  $("intro").textContent = x.intro;
  $("begin").textContent = x.begin;
  $("mic").textContent = x.mic;
  $("yes").textContent = x.yes;
  $("no").textContent = x.no;
  $("waitmsg").textContent = x.waitMsg;
  $("done").textContent = x.done;
  $("share").textContent = x.share;
  $("again").textContent = x.again;
  $("sos").textContent = x.sos;
  $("lang-gu").classList.toggle("on", state.lang === "gu");
  $("lang-hi").classList.toggle("on", state.lang === "hi");
}

// Speak text aloud. If the phone has no voice for this language, carry on silently.
function speak(text, next) {
  stopListening();
  if (!("speechSynthesis" in window)) { if (next) next(); return; }
  window.speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = t().code;
  voice.rate = 0.85; // slower, easier to follow
  voice.onend = () => next && next();
  voice.onerror = () => next && next();
  window.speechSynthesis.speak(voice);
}

function stopListening() {
  if (state.recognizer) {
    state.recognizer.onend = null;
    try { state.recognizer.abort(); } catch (e) { /* already stopped */ }
    state.recognizer = null;
  }
  $("mic").classList.remove("listening");
  $("mic").textContent = t().mic;
}

// Turn what she said into "yes", "no" or null (not understood).
function understand(heardText) {
  const words = heardText.toLowerCase().split(/[\s,.!?।]+/).filter(Boolean);
  if (words.some((w) => NO_WORDS.includes(w))) return "no";
  if (words.some((w) => YES_WORDS.includes(w))) return "yes";
  return null;
}

function listen() {
  if (!Recognition) { speak(t().buttonsOnly); return; } // browser cannot listen
  stopListening();
  const rec = new Recognition();
  state.recognizer = rec;
  rec.lang = t().code;
  rec.interimResults = false;
  rec.maxAlternatives = 3;
  let gotResult = false;

  rec.onresult = (event) => {
    gotResult = true;
    const options = Array.from(event.results[0]).map((r) => r.transcript);
    $("heard").textContent = t().heard + options[0];
    const answer = options.map(understand).find(Boolean) || null;
    stopListening();
    answer ? handleAnswer(answer) : misheard();
  };
  rec.onerror = () => { gotResult = true; stopListening(); misheard(); }; // noise, no mic, no network
  rec.onend = () => { if (!gotResult) { stopListening(); misheard(); } }; // she stayed silent

  $("mic").classList.add("listening");
  $("mic").textContent = t().listening;
  try { rec.start(); } catch (e) { misheard(); }
}

// Nothing clear was heard. Ask again, and after 3 tries rely on the big buttons.
function misheard() {
  state.tries += 1;
  if (state.tries >= MAX_TRIES) { speak(t().buttonsOnly); return; }
  speak(t().retry, listen);
}

function askNext() {
  const total = t().questions.length;
  if (state.index >= total) { finish(); return; }
  state.tries = 0;
  $("heard").textContent = "";
  $("progress").textContent = t().progress(state.index + 1, total);
  $("question").textContent = t().questions[state.index];
  show("ask");
  speak(t().questions[state.index], listen);
}

function handleAnswer(answer) {
  stopListening();
  if (answer === "yes") {
    state.results[state.index] = "done";
    state.index += 1;
    askNext();
  } else {
    // She has not done it yet. Wait until she says it is done.
    show("wait");
    speak(t().doIt);
  }
}

function finish() {
  show("end");
  $("endmsg").textContent = t().end;
  $("summary").innerHTML = "";
  t().labels.forEach((label) => {
    const li = document.createElement("li");
    li.textContent = "✔ " + label;
    $("summary").appendChild(li);
  });
  // Message for family, in English so relatives abroad can read it too.
  const lines = ENGLISH.map((label) => "✔ " + label).join("\n");
  const message = `Saathi night checklist, ${new Date().toLocaleString()}\n${lines}\nAll done. Good night!`;
  $("share").href = "https://wa.me/?text=" + encodeURIComponent(message);
  speak(t().end);
}

function restart() {
  state.index = 0;
  state.results = [];
  askNext();
}

// Wire up the buttons.
$("lang-gu").onclick = () => { state.lang = "gu"; applyLanguage(); };
$("lang-hi").onclick = () => { state.lang = "hi"; applyLanguage(); };
$("begin").onclick = restart;
$("mic").onclick = listen;
$("yes").onclick = () => handleAnswer("yes");
$("no").onclick = () => handleAnswer("no");
$("done").onclick = () => handleAnswer("yes");
$("again").onclick = () => { show("start"); applyLanguage(); };
applyLanguage();
