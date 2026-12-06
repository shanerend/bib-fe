const fileInput = document.querySelector("#file");
const localFileSection = document.querySelector("#local-file-section");
const sourceOptions = document.querySelectorAll('input[name="source"]');

const bibleInput = document.querySelector("#bible");
const bookInput = document.querySelector("#book");
const chapterInput = document.querySelector("#chapter");
const verseInput = document.querySelector("#verse");
const entryInput = document.querySelector("#entry");

const exactCountOutput = document.querySelector("#count-exact");
const relaxedCountOutput = document.querySelector("#count-relaxed");
const downloadButton = document.querySelector("#download-server-file");
const showVerseButton = document.querySelector("#show-verse");
const fullVerseOutput = document.querySelector("#full-verse");
const statusOutput = document.querySelector("#status");

const SERVER_FILE_URL = "./bib.json";

let bibleData = null;
let currentRequestId = 0;

// Keep each word's first letter and punctuation; ignore its other letters.
const makeExactComparisonText = text =>
  text
    .trim()
    .split(/\s+/u)
    .map(word => {
      const firstLetterOrNumber = word.match(/[\p{L}\p{N}]/u)?.[0] ?? "";
      const punctuation = word.replace(/[\p{L}\p{N}]/gu, "");

      return firstLetterOrNumber + punctuation;
    })
    .join("");

// Ignore punctuation, spaces, and letter case.
const makeRelaxedComparisonText = text =>
  text.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

const countCharacterDifferences = (first, second) => {
  const length = Math.max(first.length, second.length);
  let count = 0;

  for (let index = 0; index < length; index++) {
    if (first[index] !== second[index]) count++;
  }

  return count;
};

const resetCounts = () => {
  exactCountOutput.textContent = "—";
  relaxedCountOutput.textContent = "—";
};

const findSelectedVerse = () => {
  if (!bibleData || bibleData.book !== bookInput.value.trim()) {
    return null;
  }

  const chapterNumber = Number(chapterInput.value);
  const verseNumber = Number(verseInput.value);

  const chapter = bibleData.chapters.find(
    item => Number(item.chapter) === chapterNumber
  );

  return chapter?.verses.find(
    item => Number(item.verse) === verseNumber
  ) ?? null;
};

const getSelectedVerseText = verse => {
  const bibleVersion = bibleInput.value.trim();
  return verse?.[bibleVersion];
};

const updateComparison = () => {
  const verse = findSelectedVerse();

  if (!verse) {
    resetCounts();
    statusOutput.textContent = bibleData ? "No matching verse found." : "";
    return;
  }

  const verseText = getSelectedVerseText(verse);

  if (!verseText) {
    resetCounts();
    statusOutput.textContent =
      `No ${bibleInput.value.trim()} text found for this verse.`;
    return;
  }

  const target = makeExactComparisonText(verseText);

  exactCountOutput.textContent = countCharacterDifferences(
    entryInput.value,
    target
  );

  relaxedCountOutput.textContent = countCharacterDifferences(
    makeRelaxedComparisonText(entryInput.value),
    makeRelaxedComparisonText(target)
  );

  statusOutput.textContent = "";
};

const fetchServerFile = async () => {
  const response = await fetch(SERVER_FILE_URL);

  if (!response.ok) {
    throw new Error(`Could not access bib.json (${response.status}).`);
  }

  return response;
};

const loadServerFile = async () => {
  const requestId = ++currentRequestId;

  try {
    const response = await fetchServerFile();
    const data = await response.json();

    // Ignore an older request if the user has since changed the source.
    if (requestId !== currentRequestId) return;

    bibleData = data;
    updateComparison();
  } catch (error) {
    if (requestId !== currentRequestId) return;

    bibleData = null;
    resetCounts();
    statusOutput.textContent =
      `Could not load server file: ${error.message}`;
  }
};

const handleSourceChange = () => {
  const source = document.querySelector(
    'input[name="source"]:checked'
  )?.value;

  localFileSection.hidden = source !== "local";

  if (source === "server") {
    bibleInput.value = "KJV";
    loadServerFile();
    return;
  }

  if (source === "local") {
    bibleInput.value = "NIV";
    currentRequestId++;
    bibleData = null;
    resetCounts();
    statusOutput.textContent = "";
    fileInput.value = "";
  }
};

const handleFileChange = async () => {
  const file = fileInput.files[0];
  if (!file) return;

  const requestId = ++currentRequestId;

  try {
    const data = JSON.parse(await file.text());

    if (requestId !== currentRequestId) return;

    bibleData = data;
    updateComparison();
  } catch (error) {
    if (requestId !== currentRequestId) return;

    bibleData = null;
    resetCounts();
    statusOutput.textContent =
      `Could not load local file: ${error.message}`;
  }
};

const handleShowVerse = () => {
  if (!fullVerseOutput.hidden) {
    fullVerseOutput.hidden = true;
    showVerseButton.textContent = "Show verse";
    return;
  }

  const verse = findSelectedVerse();

  if (!verse) {
    statusOutput.textContent = "No matching verse found.";
    return;
  }

  const verseText = getSelectedVerseText(verse);

  if (!verseText) {
    statusOutput.textContent =
      `No ${bibleInput.value.trim()} text found for this verse.`;
    return;
  }

  fullVerseOutput.textContent = verseText;
  fullVerseOutput.hidden = false;
  showVerseButton.textContent = "Hide verse";
  statusOutput.textContent = "";
};

const handleDownload = async () => {
  try {
    const response = await fetchServerFile();
    const fileUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");

    link.href = fileUrl;
    link.download = "bib.json";
    link.click();

    URL.revokeObjectURL(fileUrl);
    statusOutput.textContent = "Server file downloaded.";
  } catch (error) {
    statusOutput.textContent =
      `Could not download server file: ${error.message}`;
  }
};

fileInput.addEventListener("change", handleFileChange);
showVerseButton.addEventListener("click", handleShowVerse);
downloadButton.addEventListener("click", handleDownload);

for (const option of sourceOptions) {
  option.addEventListener("change", handleSourceChange);
}

for (const input of [
  bibleInput,
  bookInput,
  chapterInput,
  verseInput,
  entryInput
]) {
  input.addEventListener("input", updateComparison);
}

handleSourceChange();
