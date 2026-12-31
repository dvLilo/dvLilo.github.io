(() => {
  const game = document.querySelector("#arcade");
  const get = selector => game.querySelector(selector);
  const craft = get("#craft");
  const hint = get("#hint");
  const clear = get("#clear-grid");
  const advancements = get("#advancements");
  const materials = {c:"Coal", s:"Stick", w:"Planks", i:"Iron", r:"Red dust"};
  // The grid accepts the same arrangement anywhere it fits.
  const recipes = [
    {name:"Torch", slots:" c  s    ", fact:"I built the light that follows your cursor through my name. Try it in the footer."},
    {name:"Pickaxe", slots:"iii s  s ", fact:"Dig deeper into my story on the upcoming History page. It all started with CSS in high school."},
    {name:"Door", slots:"ww ww ww ", fact:"The words “backend logic” in About open a door to a tiny factory. Send a click through it."},
    {name:"Chest", slots:"wwww wwww", fact:"I tucked a playground inside “motion” in About. Tap it to spill the letters, then toss them around."},
    {name:"Compass", slots:" i iri i ", fact:"I’ve set aside a whole page for Minecraft. Follow the “Minecraft” link in About. It’s still under construction."}
  ];

  // Original 16-unit icons. Use the same artwork for ingredients, hints and results.
  const icons = {
    c: ["#414858 M2 6h2V4h3V2h5v2h2v3h1v5h-3v2H5v-1H2Z","#8491a0 M4 6h3V4h4v2H8v2H4Z","#20242c M4 10h4V9h4V7h2v5h-3v1H5Z"],
    s: ["#87533a M1 13 12 2h3v2L4 15H1Z","#edbc72 M1 12 12 1h2L3 12Z","#be8146 M3 12 13 2l1 1L4 13Z"],
    w: ["#905238 M1 3h14v11H1Z","#d49a56 M1 3h14v3H1ZM1 7h14v2H1ZM1 10h14v2H1Z","#ffdc8c M1 2h14v1H1ZM3 4h4v1H3ZM9 10h4v1H9Z","#784732 M10 3h1v3h-1ZM5 7h1v2H5Z"],
    i: ["#8598b5 M1 9l4-6h9l1 6-4 4H1Z","#e2eaf1 M1 9l4-6h9l-4 6Z","#fff M5 3h9l-1 2H4Z","#b6c6d9 M1 9h9v3H1Z","#57718d M10 9l4-6 1 6-5 4Z"],
    r: ["#af3545 M1 11h2V9h2V7h2V4h3v3h2v2h2v2h1v2H1Z","#fa574d M3 10h3V8h2V5h2v3h1v2h2v1H3Z","#ffafa0 M6 8h2v2H6ZM3 4h2v2H3ZM12 2h2v2h-2Z"],
    Torch: ["#b77943 M6 7h4v8H6Z","#f2b760 M6 8h2v6H6Z","#ff6b34 M4 4h2V2h2V0h2v3h2v4h-2v2H6V8H4Z","#ffdf65 M6 5h2V3h1v2h1v3H6Z","#fff5ba M7 6h2v2H7Z"],
    Pickaxe: ["#b17948 M2 13 12 3l2 2L4 15H2Z","#efbf72 M2 13 12 3h1L3 14Z","#7991b0 M2 3h9v2h2v2h1v7h-2v-3h-2V8H8V6H5V5H2Z","#e5eefa M1 2h8v1h2v2h2v2h1v4h-1V8h-2V6H9V5H7V4H1Z"],
    Door: ["#965830 M3 1h10v14H3Z","#edb874 M3 1h9v13H3Z","#5e3825 M5 3h2v4H5ZM8 3h2v4H8ZM5 9h5v4H5Z","#ffea97 M10 8h2v2h-2Z","#c18044 M6 10h3v3H6Z"],
    Chest: ["#824425 M1 5h14v9H1Z","#dda155 M2 3h12v2h1v2H1V5h1ZM2 9h12v4H2Z","#ffda84 M2 3h12v1H2ZM2 9h1v4H2Z","#522f24 M1 7h14v2H1Z","#d8e4f1 M6 6h4v5H6Z","#566a7f M7 8h2v2H7Z"],
    Compass: ["#8897ac M5 1h6v1h2v2h2v8h-2v2h-2v1H5v-1H3v-2H1V4h2V2h2Z","#202732 M5 3h6v2h2v6h-2v2H5v-2H3V5h2Z","#fff M4 12l3-6 3 3Z","#ff655c M6 7l6-3-3 6Z"]
  };
  function icon(id) {
    const paths = icons[id].map(part => {
      const [fill, ...commands] = part.split(" ");
      const d = commands.join(" ");
      return `<path fill="${fill}" d="${d}"/>`;
    });
    return `<svg class="pixel" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${paths.join("")}</svg>`;
  }

  // Trim empty borders while preserving spaces between ingredients.
  function shape(slots) {
    const first = slots.search(/[^ ]/);
    if (first < 0) return "";
    const rows = slots.match(/.{3}/g);
    const left = Math.min(...rows.filter(row => row.trim()).map(row => row.search(/[^ ]/)));
    return rows.slice(Math.floor(first/3)).map(row => row.slice(left).trimEnd()).join("/").replace(/\/+$/, "");
  }

  let selected = "c";
  let recipe = recipes[0];
  let hints = false;
  let match;
  const grid = Array(9).fill(" ");
  const found = new Set();
  function addButton(container, label, click) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.addEventListener("click", click);
    get(container).append(button);
    return button;
  }
  // Keep the scattered materials in the same slots between visits.
  const inventorySlots = {c:1, s:6, w:12, i:18, r:23};
  fillSlots(".materials", 27);
  fillSlots(".crafted", 9);
  const supplies = Object.entries(materials).map(([id,name]) => {
    const button = addButton(".materials", name, () => {
      selected = id;
      highlightMaterial();
    });
    get(".materials").children[inventorySlots[id]].replaceWith(button);
    button.innerHTML = icon(id);
    button.dataset.name = name;
    button.value = id;
    button.draggable = true;
    if (id === selected) button.autofocus = true;
    button.addEventListener("dragstart", event => event.dataTransfer.setData("text/plain", id));
    return button;
  });
  function fillSlots(selector, count) {
    const row = get(selector);
    while (row.childElementCount < count) {
      const blank = document.createElement("span");
      blank.className = "blank";
      row.append(blank);
    }
  }
  function highlightMaterial() {
    supplies.forEach(button => button.setAttribute("aria-pressed", button.value === selected));
  }
  const cells = grid.map((_, i) => {
    const cell = addButton(".craft-grid", "", () => {
      grid[i] = grid[i] === selected ? " " : selected;
      update();
    });
    cell.addEventListener("dragover", event => event.preventDefault());
    cell.addEventListener("drop", event => {
      event.preventDefault();
      const id = event.dataTransfer.getData("text/plain");
      if (Object.hasOwn(materials,id)) {
        grid[i] = id;
        update();
      }
    });
    return cell;
  });
  const shelf = recipes.map(item => {
    const button = addButton(".recipes", item.name, () => {
      recipe = item;
      hints = !found.has(item);
      grid.fill(" ");
      update(found.has(item));
    });
    button.innerHTML = icon(item.name)+item.name;
    return button;
  });

  function update(revealed = false) {
    const pattern = shape(grid.join(""));
    match = recipes.find(item => shape(item.slots) === pattern);
    const showHint = hints && !match && !revealed;
    cells.forEach((cell, i) => {
      const empty = grid[i] === " ";
      const id = empty && showHint ? recipe.slots[i] : grid[i];
      cell.innerHTML = id === " " ? "" : icon(id);
      cell.classList.toggle("guide", empty && id !== " ");
      const label = id === " " ? "Empty" : (empty ? "Hint, " : "") + materials[id];
      cell.setAttribute("aria-label", `Row ${Math.floor(i/3)+1}, column ${i%3+1}. ${label}`);
      cell.title = label;
    });
    shelf.forEach((button,i) => {
      const item = recipes[i];
      button.classList.toggle("found", found.has(item));
      button.setAttribute("aria-pressed", recipe === item);
      button.setAttribute("aria-label", item.name + (found.has(item) ? ", discovered" : ""));
    });
    hint.textContent = hints ? "Hide hint" : "Show hint";
    hint.setAttribute("aria-pressed", hints);
    clear.disabled = !pattern;
    craft.disabled = !match;
    craft.innerHTML = match ? icon(match.name) : "";
    craft.setAttribute("aria-label", match ? "Craft " + match.name : "Output");
    get("#progress").textContent = found.size + " / " + recipes.length + " found";
    if (revealed) showAdvancement(recipe);
  }

  function showAdvancement(item) {
    // Replaying a fact refreshes its toast instead of stacking duplicates.
    advancements.querySelector(`[data-item="${item.name}"]`)?.remove();
    const toast = document.createElement("div");
    toast.className = "advancement";
    toast.dataset.item = item.name;
    toast.innerHTML = icon(item.name) + `<p><strong>Advancement Made!</strong> ${item.name}<br>${item.fact}</p>`;
    advancements.prepend(toast);
    if (advancements.childElementCount > 3) advancements.lastElementChild.remove();
    setTimeout(() => toast.remove(), 9000);
  }

  craft.onclick = () => {
    if (!match) return;
    recipe = match;
    if (!found.has(recipe)) {
      const item = recipe;
      found.add(item);
      const slot = get(".crafted .blank");
      const button = addButton(".crafted", item.name, () => showAdvancement(item));
      button.dataset.name = item.name;
      button.innerHTML = icon(item.name);
      slot.replaceWith(button);
    }
    grid.fill(" ");
    update(true);
    get(`.crafted button[data-name="${recipe.name}"]`).focus({preventScroll:true});
  };
  get(".book-toggle").onclick = event => {
    const book = get("#recipe-book");
    book.hidden = !book.hidden;
    event.currentTarget.setAttribute("aria-expanded", !book.hidden);
  };
  hint.onclick = () => { hints = !hints; update(); };
  clear.onclick = () => { grid.fill(" "); update(); };
  highlightMaterial();
  update();
  document.querySelector(".cta").onclick = () => game.showModal();
  game.addEventListener("close", () => advancements.replaceChildren());
  get(".game-close").onclick = () => game.close();
  game.onclick = event => { if (event.target === game) game.close(); };
})();
