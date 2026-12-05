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

let verses = [];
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

const isValidData = data =>
  Array.isArray(data) && data.every(item =>
    item &&
    typeof item.book === "string" &&
    typeof item.text === "string" &&
    Number.isFinite(Number(item.chapter)) &&
    Number.isFinite(Number(item.verse))
  );

const loadData = data => {
  if (!isValidData(data)) {
    throw new Error("The JSON must be an array of valid verse records.");
  }

  verses = data;
  updateComparison();
};

const updateComparison = () => {
  const book = bookInput.value.trim();
  const chapter = Number(bookChapterValue());
  const verse = Number(verseInput.value);

  const match = verses.find(item =>
    item.book === book &&
    Number(item.chapter) === chapter &&
    Number(item.verse) === verse
  );

  if (!match) {
    resetCounts();
    status.textContent = verses.length ? "No matching verse found." : "";
    return;
  }

  const target = makeComparisonText(match.text);

  countExactOutput.textContent = countDifferences(entryInput.value, target);
  countRelaxedOutput.textContent = countDifferences(
    makeRelaxedComparisonText(entryInput.value),
    makeRelaxedComparisonText(target)
  );

  status.textContent = "";
};

const bookChapterValue = () => chapterInput.value;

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

    verses = [];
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
    verses = [];
    resetCounts();
    status.textContent = "";
    fileInput.value = "";
  }
};

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;

  const requestId = ++sourceRequestId;

  try {
    const data = JSON.parse(await file.text());

    if (requestId !== sourceRequestId) return;

    loadData(data);
  } catch (error) {
    if (requestId !== sourceRequestId) return;

    verses = [];
    resetCounts();
    status.textContent = `Could not load local file: ${error.message}`;
  }
});

downloadButton.addEventListener("click", async () => {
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
});

sourceOptions.forEach(option => {
  option.addEventListener("change", updateSourceDisplay);
});

[bookInput, chapterInput, verseInput, entryInput].forEach(input => {
  input.addEventListener("input", updateComparison);
});

// Apply the initially selected source on page load.
updateSourceDisplay();
