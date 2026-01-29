/***********************
 * WORD LIST (use image links)
 ***********************/
const WORDS = [
  { word: "皮球", pinyin: "pí qiú", image: "https://i.postimg.cc/cHJ0b65M/Gemini-Generated-Image-6n5q0s6n5q0s6n5q.png" },
  { word: "书包", pinyin: "shū bāo", image: "https://i.postimg.cc/Prw24B0c/School-bag.png" },
  { word: "火车", pinyin: "huǒ chē", image: "https://i.postimg.cc/rmsQbLGr/IMG-8838.png" },
  { word: "苹果", pinyin: "píng guǒ", image: "https://i.postimg.cc/cJLR4y9W/Apple.png" },
  { word: "飞机", pinyin: "fēi jī", image: "https://i.postimg.cc/L5zvHPkZ/Airplane.png" },
  { word: "牛奶", pinyin: "niú nǎi", image: "https://i.postimg.cc/kG8F3M25/IMG-8837.png" },
];

const EXTRA_DISTRACTORS = [
  "山","水","木","火","田","日","月","星","雨","风","云","花","草","鱼","鸟","门","车","人","大","小"
];

/***********************
 * ELEMENTS
 ***********************/
const gridEl = document.getElementById("grid");
const logEl = document.getElementById("log");
const targetEl = document.getElementById("targetWord");
const hintBtn = document.getElementById("hintBtn");

const overlay = document.getElementById("overlay");
const modalTitle = document.getElementById("modalTitle");
const revealBox = document.getElementById("revealBox");
const revealText = document.getElementById("revealText");
const revealImg  = document.getElementById("revealImg");
const nextBtn = document.getElementById("nextBtn");

/***********************
 * STATE
 ***********************/
let current = null;
let cards = [];          // { char, removed, el }
let selected = [];       // indices
let locked = false;
let hintTimeout = null;

// Important: must reset each time overlay opens
let revealShown = false;

/***********************
 * HELPERS
 ***********************/
function shuffle(arr){
  const a = arr.slice();
  for (let i=a.length-1; i>0; i--){
    const j = Math.floor(Math.random()*(i+1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function setLog(msg, tone="muted"){
  logEl.classList.remove("muted","good","bad");
  logEl.classList.add(tone);
  logEl.textContent = msg;
}

function pickNextWord(){
  current = WORDS[Math.floor(Math.random() * WORDS.length)];
}

function buildDistractorPool(){
  const fromWords = WORDS.flatMap(w => w.word.split(""));
  return [...new Set([...fromWords, ...EXTRA_DISTRACTORS])];
}

function resetRevealUI(){
  revealShown = false;                // ✅ reset every time overlay opens
  revealText.style.display = "block";
  revealText.textContent = "Tap to reveal the picture!";
  revealImg.style.display = "none";
  revealImg.src = "";
  revealImg.alt = "";
  revealImg.onload = null;
  revealImg.onerror = null;
}

function openOverlay(){
  locked = true;
  overlay.classList.add("open");
  overlay.setAttribute("aria-hidden", "false");
}

function closeOverlay(){
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
  locked = false;
}

/***********************
 * ROUND SETUP
 ***********************/
function newRound(){
  locked = false;
  selected = [];

  if (hintTimeout){
    clearTimeout(hintTimeout);
    hintTimeout = null;
  }
  hintBtn.disabled = false;

  pickNextWord();
  const [a,b] = current.word.split("");

  // Update target text node safely
  if (targetEl.firstChild) {
    targetEl.firstChild.nodeValue = current.word;
  } else {
    targetEl.textContent = current.word;
  }

  // Build deck: 2 correct chars + 7 distractors
  const pool = buildDistractorPool().filter(ch => ch !== a && ch !== b);

  const distractors = [];
  const used = new Set([a,b]);
  while (distractors.length < 7){
    const ch = pool[Math.floor(Math.random() * pool.length)];
    if (!used.has(ch)){
      used.add(ch);
      distractors.push(ch);
    }
  }

  const deck = shuffle([a,b, ...distractors]);

  // Render grid
  gridEl.innerHTML = "";
  cards = deck.map((ch, idx) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "card";
    el.textContent = ch;
    el.addEventListener("click", () => onCardTap(idx));
    gridEl.appendChild(el);
    return { char: ch, removed: false, el };
  });

  setLog(`Find: ${current.word}. Tap two cards.`, "muted");
  resetRevealUI();
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
}

/***********************
 * CARD INTERACTION
 ***********************/
function selectCard(idx){
  cards[idx].el.classList.add("selected");
}

function unselectCard(idx){
  cards[idx].el.classList.remove("selected");
}

function clearSelection(){
  selected.forEach(unselectCard);
  selected = [];
}

function shake(indices){
  indices.forEach(i => {
    const el = cards[i].el;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
    setTimeout(() => el.classList.remove("shake"), 420);
  });
}

function removeCard(idx){
  const c = cards[idx];
  c.removed = true;
  c.el.classList.add("removing");
  setTimeout(() => {
    c.el.classList.remove("selected", "removing");
    c.el.classList.add("empty");
    c.el.textContent = "";
    c.el.disabled = true;
  }, 210);
}

function isCorrectPair(ch1, ch2){
  const [a,b] = current.word.split("");
  return (ch1 === a && ch2 === b) || (ch1 === b && ch2 === a);
}

function onCardTap(idx){
  if (locked) return;

  const c = cards[idx];
  if (!c || c.removed) return;

  // Toggle off if tapped again
  if (selected.includes(idx)){
    unselectCard(idx);
    selected = selected.filter(x => x !== idx);
    return;
  }

  if (selected.length >= 2) return;

  selectCard(idx);
  selected.push(idx);

  if (selected.length === 2){
    checkMatch();
  }
}

function checkMatch(){
  locked = true;

  const [i1, i2] = selected;
  const ch1 = cards[i1].char;
  const ch2 = cards[i2].char;

  if (isCorrectPair(ch1, ch2)){
    setLog("✅ Correct!", "good");

    removeCard(i1);
    removeCard(i2);

    setTimeout(() => {
      modalTitle.textContent = `You found: ${current.word}!`;
      resetRevealUI();       // ✅ ensures reveal works every round
      openOverlay();
    }, 260);

  } else {
    setLog("❌ Try again", "bad");
    shake([i1, i2]);

    setTimeout(() => {
      clearSelection();
      locked = false;
      setLog(`Find: ${current.word}. Tap two cards.`, "muted");
    }, 650);
  }
}

/***********************
 * HINT BUTTON (pinyin)
 ***********************/
hintBtn.addEventListener("click", () => {
  if (!current) return;
  if (locked) return;

  hintBtn.disabled = true;
  setLog(`拼音: ${current.pinyin}`, "muted");

  if (hintTimeout) clearTimeout(hintTimeout);
  hintTimeout = setTimeout(() => {
    setLog(`Find: ${current.word}. Tap two cards.`, "muted");
    hintBtn.disabled = false;
  }, 2500);
});

/***********************
 * OVERLAY REVEAL (image links)
 ***********************/
revealBox.addEventListener("click", () => {
  if (revealShown) return;
  revealShown = true;

  const src = (current && typeof current.image === "string")
    ? current.image.trim()
    : "";

  // Only show "No picture yet" when there is no link
  if (!src){
    revealImg.style.display = "none";
    revealText.style.display = "block";
    revealText.textContent = "No picture yet 🙂 (You can add it later)";
    return;
  }

  // Loading state
  revealImg.style.display = "none";
  revealText.style.display = "block";
  revealText.textContent = "Loading…";

  revealImg.onload = () => {
    revealText.style.display = "none";
    revealImg.style.display = "block";
  };

  revealImg.onerror = () => {
    revealImg.style.display = "none";
    revealText.style.display = "block";
    revealText.textContent = "Image link not working 🙂 (Try another link)";
  };

  revealImg.src = src;       // set last
  revealImg.alt = current.word;
});

/***********************
 * CONTINUE BUTTON
 ***********************/
nextBtn.addEventListener("click", () => {
  closeOverlay();
  newRound();
});

// Kid-proof: clicking outside does nothing
overlay.addEventListener("click", (e) => {
  if (e.target === overlay) {
    // do nothing
  }
});

/***********************
 * START
 ***********************/
newRound();
