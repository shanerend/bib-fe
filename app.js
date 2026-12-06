const fileInput = document.querySelector("#file");
const localFileSection = document.querySelector("#local-file-section");
const sourceOptions = document.querySelectorAll('input[name="source"]');
const bookInput = document.querySelector("#book");
const chapterInput = document.querySelector("#chapter");
const verseInput = document.querySelector("#verse");
const entryInput = document.querySelector("#entry");
const countExactOutput = document.querySelector("#count-exact");
const countRelaxedOutput = document.querySelector("#count-relaxed");
const downloadButton = document.querySelector("#download-server-file");
const status = document.querySelector("#status");
const showVerseButton = document.querySelector("#show-verse");
const fullVerseOutput = document.querySelector("#full-verse");

let bibleData = null;
let sourceRequestId = 0;

const makeComparisonText = text =>
  text
    .trim()
    .split(/\s+/u)
    .map(word => {
      const firstLetter = word.match(/[\p{L}\p{N}]/u)?.[0] ?? "";
      const punctuation = word.replace(/[\p{L}\p{N}]/gu, "");
      return firstLetter + punctuation;
    })
    .join("");

const makeRelaxedComparisonText = text =>
  text.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

const countDifferences = (value, target) => {
  const length = Math.max(value.length, target.length);
  let differences = 0;

  for (let index = 0; index < length; index++) {
    if (value[index] !== target[index]) differences++;
  }

  return differences;
};

const resetCounts = () => {
  countExactOutput.textContent = "—";
  countRelaxedOutput.textContent = "—";
};

const validateData = data => {
  if (
    !data ||
    typeof data.book !== "string" ||
    !Array.isArray(data.chapters)
  ) {
    throw new Error("The JSON must contain a book and an array of chapters.");
  }

  for (const chapter of data.chapters) {
    if (
      !chapter ||
      !Number.isFinite(Number(chapter.chapter)) ||
      !Array.isArray(chapter.verses)
    ) {
      throw new Error("Each chapter must have a chapter number and verses.");
    }

    for (const verse of chapter.verses) {
      if (
        !verse ||
        !Number.isFinite(Number(verse.verse)) ||
        typeof verse.NIV !== "string"
      ) {
        throw new Error("Each verse must have a verse number and NIV text.");
      }
    }
  }

  return data;
};

const findSelectedVerse = () => {
  const book = bookInput.value.trim();
  const chapterNumber = Number(chapterInput.value);
  const verseNumber = Number(verseInput.value);

  const chapter = bibleData?.book === book
    ? bibleData.chapters.find(
        item => Number(item.chapter) === chapterNumber
      )
    : null;

  return chapter?.verses.find(
    item => Number(item.verse) === verseNumber
  );
};

const updateComparison = () => {
  const match = findSelectedVerse();

  if (!match) {
    resetCounts();
    status.textContent = bibleData ? "No matching verse found." : "";
    return;
  }

  const target = makeComparisonText(match.NIV);

  countExactOutput.textContent = countDifferences(entryInput.value, target);
  countRelaxedOutput.textContent = countDifferences(
    makeRelaxedComparisonText(entryInput.value),
    makeRelaxedComparisonText(target)
  );

  status.textContent = "";
};

const loadData = data => {
  bibleData = validateData(data);
  updateComparison();
};

const fetchServerFile = async () => {
  const response = await fetch("./bib.json");

  if (!response.ok) {
    throw new Error(`Could not access bib.json (${response.status}).`);
  }

  return response;
};

const loadServerFile = async () => {
  const requestId = ++sourceRequestId;

  try {
    const response = await fetchServerFile();
    const data = await response.json();

    if (requestId !== sourceRequestId) return;

    loadData(data);
  } catch (error) {
    if (requestId !== sourceRequestId) return;

    bibleData = null;
    resetCounts();
    status.textContent = `Could not load server file: ${error.message}`;
  }
};

const updateSourceDisplay = () => {
  const selectedSource = document.querySelector(
    'input[name="source"]:checked'
  )?.value;

  localFileSection.hidden = selectedSource !== "local";

  if (selectedSource === "server") {
    loadServerFile();
  } else if (selectedSource === "local") {
    sourceRequestId++;
    bibleData = null;
    resetCounts();
    status.textContent = "";
    fileInput.value = "";
  }
};

const handleFileChange = async () => {
  const file = fileInput.files[0];
  if (!file) return;

  const requestId = ++sourceRequestId;

  try {
    const data = JSON.parse(await file.text());

    if (requestId !== sourceRequestId) return;

    loadData(data);
  } catch (error) {
    if (requestId !== sourceRequestId) return;

    bibleData = null;
    resetCounts();
    status.textContent = `Could not load local file: ${error.message}`;
  }
};

const handleShowVerse = () => {
  const match = findSelectedVerse();

  if (!match) {
    fullVerseOutput.hidden = true;
    status.textContent = "No matching verse found.";
    return;
  }

  fullVerseOutput.textContent = match.NIV;
  fullVerseOutput.hidden = false;
};

const handleDownload = async () => {
  try {
    const response = await fetchServerFile();
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "bib.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    status.textContent = "Server file downloaded.";
  } catch (error) {
    status.textContent = `Could not download server file: ${error.message}`;
  }
};

fileInput.addEventListener("change", handleFileChange);
showVerseButton.addEventListener("click", handleShowVerse);
downloadButton.addEventListener("click", handleDownload);

for (const option of sourceOptions) {
  option.addEventListener("change", updateSourceDisplay);
}


for (const input of [bookInput, chapterInput, verseInput, entryInput]) {
  input.addEventListener("input", updateComparison);
}

updateSourceDisplay();
