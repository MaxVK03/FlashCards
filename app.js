const LEGACY_STORAGE_KEY = "flashcards.deck.v1";
const STORAGE_KEY = "flashcards.decks.v1";

const homeView = document.querySelector("#homeView");
const studyView = document.querySelector("#studyView");
const deckForm = document.querySelector("#deckForm");
const deckNameInput = document.querySelector("#deckName");
const importDeckFile = document.querySelector("#importDeckFile");
const importDeck = document.querySelector("#importDeck");
const importStatus = document.querySelector("#importStatus");
const deckLibrary = document.querySelector("#deckLibrary");
const backHome = document.querySelector("#backHome");
const activeDeckName = document.querySelector("#activeDeckName");

const form = document.querySelector("#cardForm");
const frontInput = document.querySelector("#frontText");
const backInput = document.querySelector("#backText");
const flashcard = document.querySelector("#flashcard");
const cardFront = document.querySelector("#cardFront");
const cardBack = document.querySelector("#cardBack");
const backReference = document.querySelector("#backReference");
const cardCounter = document.querySelector("#cardCounter");
const prevCard = document.querySelector("#prevCard");
const nextCard = document.querySelector("#nextCard");
const flipCard = document.querySelector("#flipCard");
const deckList = document.querySelector("#deckList");
const exportDeck = document.querySelector("#exportDeck");
const clearDeck = document.querySelector("#clearDeck");

let decks = loadDecks();
let activeDeckId = decks[0]?.id || null;
let currentIndex = currentDeck()?.cards.length ? 0 : -1;
let isFlipped = false;

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function makeDeck(name, cards = []) {
  return {
    id: createId(),
    name,
    cards,
    createdAt: Date.now(),
  };
}

function loadDecks() {
  try {
    const savedDecks = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(savedDecks)) return normalizeDecks(savedDecks);
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }

  try {
    const legacyCards = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "[]");
    if (Array.isArray(legacyCards) && legacyCards.length) {
      const migratedDecks = [makeDeck("My first deck", legacyCards)];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migratedDecks));
      return migratedDecks;
    }
  } catch {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  }

  return [];
}

function normalizeDecks(savedDecks) {
  return savedDecks
    .filter((deck) => deck && typeof deck.name === "string" && Array.isArray(deck.cards))
    .map((deck) => ({
      id: deck.id || createId(),
      name: deck.name.trim() || "Untitled deck",
      cards: deck.cards.filter((card) => card?.front && card?.back),
      createdAt: deck.createdAt || Date.now(),
    }));
}

function saveDecks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
}

function filenameFromDeckName(name) {
  const filename = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return filename || "flash-card-deck";
}

function exportCurrentDeck() {
  const deck = currentDeck();
  if (!deck?.cards.length) return;

  const exportData = {
    name: deck.name,
    cards: deck.cards.map(({ front, back }) => ({ front, back })),
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filenameFromDeckName(deck.name)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function validateImportedCards(cards) {
  if (!Array.isArray(cards)) return [];

  return cards
    .map((card) => ({
      front: String(card?.front || "").trim(),
      back: String(card?.back || "").trim(),
      createdAt: Date.now(),
    }))
    .filter((card) => card.front && card.back);
}

function importDeckFromJson(file) {
  if (!file) {
    importStatus.textContent = "Choose a JSON file first.";
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const imported = JSON.parse(String(reader.result || ""));
      const cards = validateImportedCards(imported.cards);

      if (!cards.length) {
        importStatus.textContent = "No valid cards found in that file.";
        return;
      }

      const fallbackName = file.name.replace(/\.json$/i, "").trim() || "Imported deck";
      const deckName = typeof imported.name === "string" && imported.name.trim()
        ? imported.name.trim()
        : fallbackName;
      const deck = makeDeck(deckName, cards);

      decks.push(deck);
      saveDecks();
      importDeckFile.value = "";
      importStatus.textContent = "";
      showStudy(deck.id);
    } catch {
      importStatus.textContent = "That file is not valid JSON.";
    }
  });
  reader.addEventListener("error", () => {
    importStatus.textContent = "Could not read that file.";
  });
  reader.readAsText(file);
}

function currentDeck() {
  return decks.find((deck) => deck.id === activeDeckId) || null;
}

function currentCard() {
  const deck = currentDeck();
  return deck && currentIndex >= 0 ? deck.cards[currentIndex] : null;
}

function setFlipped(nextValue) {
  isFlipped = nextValue;
  flashcard.classList.toggle("is-flipped", isFlipped);
}

function showHome() {
  homeView.classList.remove("is-hidden");
  studyView.classList.add("is-hidden");
  setFlipped(false);
  renderHome();
}

function showStudy(deckId) {
  activeDeckId = deckId;
  currentIndex = currentDeck()?.cards.length ? 0 : -1;
  setFlipped(false);
  homeView.classList.add("is-hidden");
  studyView.classList.remove("is-hidden");
  renderStudy();
}

function renderHome() {
  deckLibrary.innerHTML = "";

  if (!decks.length) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty-state";
    emptyItem.textContent = "Create a deck to start adding cards.";
    deckLibrary.append(emptyItem);
    return;
  }

  decks.forEach((deck) => {
    const item = document.createElement("li");
    item.className = "library-card";

    const details = document.createElement("div");
    const title = document.createElement("h2");
    title.textContent = deck.name;
    const count = document.createElement("p");
    count.textContent = `${deck.cards.length} ${deck.cards.length === 1 ? "card" : "cards"}`;
    details.append(title, count);

    const actions = document.createElement("div");
    actions.className = "library-actions";

    const openButton = document.createElement("button");
    openButton.className = "open-deck-button";
    openButton.type = "button";
    openButton.textContent = "Open";
    openButton.addEventListener("click", () => showStudy(deck.id));

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.title = "Delete deck";
    deleteButton.setAttribute("aria-label", `Delete ${deck.name}`);
    deleteButton.textContent = "×";
    deleteButton.addEventListener("click", () => {
      decks = decks.filter((savedDeck) => savedDeck.id !== deck.id);
      if (activeDeckId === deck.id) activeDeckId = decks[0]?.id || null;
      saveDecks();
      renderHome();
    });

    actions.append(openButton, deleteButton);
    item.append(details, actions);
    deckLibrary.append(item);
  });
}

function renderStudyCard() {
  const deck = currentDeck();
  const card = currentCard();
  const hasCards = Boolean(card);
  const cardCount = deck?.cards.length || 0;

  activeDeckName.textContent = deck?.name || "Deck";
  cardFront.textContent = hasCards ? card.front : "Add a card to begin.";
  backReference.textContent = hasCards ? card.front : "Add a card to begin.";
  cardBack.textContent = hasCards ? card.back : "The back side will appear here.";
  cardCounter.textContent = `${cardCount} ${cardCount === 1 ? "card" : "cards"}`;

  prevCard.disabled = cardCount < 2;
  nextCard.disabled = cardCount < 2;
  flipCard.disabled = !hasCards;
  flashcard.disabled = !hasCards;
}

function renderCardList() {
  const deck = currentDeck();
  deckList.innerHTML = "";

  if (!deck?.cards.length) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty-state";
    emptyItem.textContent = "No cards yet.";
    deckList.append(emptyItem);
    return;
  }

  deck.cards.forEach((card, index) => {
    const item = document.createElement("li");
    item.className = "deck-item";
    item.classList.toggle("is-active", index === currentIndex);

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.setAttribute("aria-label", `Study card ${index + 1}`);
    selectButton.addEventListener("click", () => {
      currentIndex = index;
      setFlipped(false);
      renderStudy();
    });

    const front = document.createElement("strong");
    front.textContent = card.front;

    const back = document.createElement("span");
    back.textContent = card.back;

    selectButton.append(front, back);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.title = "Delete card";
    deleteButton.setAttribute("aria-label", `Delete card ${index + 1}`);
    deleteButton.textContent = "×";
    deleteButton.addEventListener("click", () => {
      deck.cards.splice(index, 1);
      if (!deck.cards.length) {
        currentIndex = -1;
      } else if (currentIndex >= deck.cards.length) {
        currentIndex = deck.cards.length - 1;
      }
      setFlipped(false);
      saveDecks();
      renderStudy();
    });

    item.append(selectButton, deleteButton);
    deckList.append(item);
  });
}

function renderStudy() {
  renderStudyCard();
  renderCardList();
  exportDeck.disabled = !currentDeck()?.cards.length;
  clearDeck.disabled = !currentDeck()?.cards.length;
}

function moveCard(direction) {
  const deck = currentDeck();
  if (!deck || deck.cards.length < 2) return;
  currentIndex = (currentIndex + direction + deck.cards.length) % deck.cards.length;
  setFlipped(false);
  renderStudy();
}

deckForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = deckNameInput.value.trim();
  if (!name) return;

  const deck = makeDeck(name);
  decks.push(deck);
  saveDecks();
  deckForm.reset();
  showStudy(deck.id);
});

importDeck.addEventListener("click", () => {
  importDeckFromJson(importDeckFile.files[0]);
});

backHome.addEventListener("click", showHome);

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const deck = currentDeck();
  const front = frontInput.value.trim();
  const back = backInput.value.trim();
  if (!deck || !front || !back) return;

  deck.cards.push({ front, back, createdAt: Date.now() });
  currentIndex = deck.cards.length - 1;
  setFlipped(false);
  saveDecks();
  renderStudy();
  form.reset();
  frontInput.focus();
});

flashcard.addEventListener("click", () => {
  if (currentCard()) setFlipped(!isFlipped);
});

flipCard.addEventListener("click", () => {
  if (currentCard()) setFlipped(!isFlipped);
});

prevCard.addEventListener("click", () => moveCard(-1));
nextCard.addEventListener("click", () => moveCard(1));
exportDeck.addEventListener("click", exportCurrentDeck);

clearDeck.addEventListener("click", () => {
  const deck = currentDeck();
  if (!deck?.cards.length) return;
  deck.cards = [];
  currentIndex = -1;
  setFlipped(false);
  saveDecks();
  renderStudy();
});

document.addEventListener("keydown", (event) => {
  if (homeView.classList.contains("is-hidden") === false) return;
  if (event.target.matches("input, textarea")) return;
  if (event.key === "ArrowLeft") moveCard(-1);
  if (event.key === "ArrowRight") moveCard(1);
  if (event.key === " " && currentCard()) {
    event.preventDefault();
    setFlipped(!isFlipped);
  }
});

renderHome();
