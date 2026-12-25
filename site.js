const alts = {
  overview:
    "Overhaul in the dark Moonlight theme. Five pixel captains sit at the top of the sidebar, above sections of threads. The chief of staff sums up what the others did.",
  captain:
    "A card beside the captain Bug fixer with its last message and its two threads, one of them running.",
  calendar: "The sidebar shows a week of scheduled runs, each with the captain that does it.",
  light: "The same window in the light theme.",
};

const shot = document.querySelector("#shot");
const buttons = [...document.querySelectorAll("[data-view]")];
let wanted = "overview";

const load = (name) => {
  const image = new Image();
  image.src = `img/${name}.webp`;
  return image.decode();
};

async function show(name) {
  if (name === wanted) return;
  wanted = name;
  for (const button of buttons)
    button.setAttribute("aria-pressed", String(button.dataset.view === name));
  // The old picture stays until the new one is ready, so slow connections see no gap.
  await load(name).catch(() => {});
  if (wanted !== name) return;
  shot.classList.add("away");
  await new Promise((done) => setTimeout(done, 140));
  if (wanted !== name) return;
  shot.src = `img/${name}.webp`;
  shot.alt = alts[name];
  shot.classList.remove("away");
}

for (const button of buttons) {
  button.addEventListener("click", () => {
    button.scrollIntoView({ block: "nearest", inline: "nearest" });
    void show(button.dataset.view);
  });
  button.addEventListener("pointerenter", () => void load(button.dataset.view).catch(() => {}), {
    once: true,
  });
}

const copy = document.querySelector("#copy");
copy.addEventListener("click", async () => {
  const command = document.querySelector("#command");
  try {
    // The formatter wraps the command in the page, so put it back on one line.
    await navigator.clipboard.writeText(command.textContent.trim().replace(/\s+/g, " "));
    copy.textContent = "Copied";
  } catch {
    // Without clipboard access, select the text so a key press copies it.
    getSelection().selectAllChildren(command);
    copy.textContent = "Selected";
  }
  setTimeout(() => (copy.textContent = "Copy"), 1800);
});
