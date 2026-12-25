const views = {
  overview: {
    alt: "Overhaul in the dark Moonlight theme. Five pixel captains sit at the top of the sidebar, above sections of threads. The chief of staff sums up what the others did.",
    caption: "Captains at the top, their threads right below.",
  },
  captain: {
    alt: "A card beside the captain Bug fixer with its last message and its two threads, one of them running.",
    caption: "Point at a captain to see what it said and what it is running.",
  },
  edit: {
    alt: "A window for editing a captain: eighteen pixel faces, eighteen colors, a name, a subtitle, a project and a place in the sidebar.",
    caption: "Pick from 18 faces, then give it a name and a place.",
    focus: "50% 0%",
  },
  calendar: {
    alt: "The sidebar shows a week of scheduled runs, each with the captain that does it.",
    caption: "Wake captains on a schedule and see the week ahead.",
  },
  customize: {
    alt: "A panel with choices for row size, captain size, sorting and what the sidebar shows.",
    caption: "Big faces, small faces or a list. Hide what you do not need.",
  },
  light: {
    alt: "The same window in the light theme.",
    caption: "Light, dark and your own themes.",
  },
};

const shot = document.querySelector("#shot");
const caption = document.querySelector("#caption");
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
  const { alt, caption: text, focus = "0% 0%" } = views[name];
  shot.src = `img/${name}.webp`;
  shot.alt = alt;
  shot.style.setProperty("--focus", focus);
  caption.textContent = text;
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
    await navigator.clipboard.writeText(command.textContent);
    copy.textContent = "Copied";
  } catch {
    // Without clipboard access, select the text so a key press copies it.
    getSelection().selectAllChildren(command);
    copy.textContent = "Selected";
  }
  setTimeout(() => (copy.textContent = "Copy"), 1800);
});
