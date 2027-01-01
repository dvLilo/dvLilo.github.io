(() => {
  const game = document.querySelector("#arcade");
  const get = selector => game.querySelector(selector);
  const craft = get("#craft");
  const advancements = get("#advancements");
  const materials = {c:"Coal", s:"Stick", w:"Oak Planks", i:"Iron Ingot", r:"Redstone Dust", g:"Gold Ingot"};
  // The grid accepts the same arrangement anywhere it fits.
  const recipes = [
    {name:"Torch", slots:" c  s    ", fact:"I built the light that follows your cursor through my name. Try it in the footer."},
    {name:"Iron Pickaxe", slots:"iii s  s ", fact:"Dig deeper into my story on the upcoming History page. It all started with CSS in high school."},
    {name:"Oak Door", slots:"ww ww ww ", fact:"The words “backend logic” in About open a door to a tiny factory. Send a click through it."},
    {name:"Chest", slots:"wwww wwww", fact:"I tucked a playground inside “motion” in About. Tap it to spill the letters, then toss them around."},
    {name:"Compass", slots:" i iri i ", fact:"I’ve set aside a whole page for Minecraft. Follow the “Minecraft” link in About. It’s still under construction."},
    {name:"Clock", slots:" g grg g ", fact:"My upcoming History page scrolls sideways, from high school CSS to today."}
  ];

  function icon(id) {
    const folder = Object.hasOwn(materials, id) ? "materials" : "items";
    const texture = (materials[id] ?? id).toLowerCase().replaceAll(" ", "-");
    return `<span class="pixel"><img src="assets/${folder}/${texture}.png" alt="" draggable="false"></span>`;
  }

  // Trim empty borders while preserving spaces between ingredients.
  function shape(slots) {
    const first = slots.search(/[^ ]/);
    if (first < 0) return "";
    const rows = slots.match(/.{3}/g);
    const left = Math.min(...rows.filter(row => row.trim()).map(row => row.search(/[^ ]/)));
    return rows.slice(Math.floor(first/3)).map(row => row.slice(left).trimEnd()).join("/").replace(/\/+$/, "");
  }

  let selected = null;
  let preview = null;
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
  const inventorySlots = {c:1, s:6, w:12, i:18, r:23, g:16};
  fillSlots(".materials", 27);
  fillSlots(".crafted", 9);
  const supplies = Object.entries(materials).map(([id,name]) => {
    const button = addButton(".materials", name, event => {
      if (!event.detail) selectMaterial(id);
    });
    get(".materials").children[inventorySlots[id]].replaceWith(button);
    button.innerHTML = icon(id);
    button.dataset.name = name;
    button.value = id;
    if (id === "c") button.autofocus = true;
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
  const carried = get(".carried");
  const board = get(".craft-grid");
  let stroke = null;

  function selectMaterial(id) {
    selected = id;
    supplies.forEach(button => button.setAttribute("aria-pressed", button.value === selected));
    carried.innerHTML = id ? icon(id) : "";
    carried.hidden = true;
  }

  function moveItem(event) {
    carried.hidden = !selected || event.pointerType === "touch";
    if (!carried.hidden) {
      carried.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
    }
  }

  function toggleSlot(i) {
    grid[i] = !selected || grid[i] === selected ? " " : selected;
    update();
  }
  const cells = grid.map((_, i) => addButton(".craft-grid", "", event => {
    // Pointer gestures are handled below. Keep native keyboard activation.
    if (!event.detail) toggleSlot(i);
  }));

  // Split each movement at grid lines so fast swipes also fill skipped cells.
  function paint(event) {
    const {left, top, width, height} = board.getBoundingClientRect();
    const x = (event.clientX - left) * 3 / width;
    const y = (event.clientY - top) * 3 / height;
    const {x:fromX = x, y:fromY = y} = stroke;
    const dx = x - fromX, dy = y - fromY;
    const cuts = [0, 1];
    for (let line = 0; line <= 3; line++) {
      if (dx) cuts.push((line - fromX) / dx);
      if (dy) cuts.push((line - fromY) / dy);
    }
    const times = cuts.filter(t => t >= 0 && t <= 1).sort((a,b) => a-b);
    let changed = false;
    for (let i = 1; i < times.length; i++) {
      if (times[i] - times[i-1] < 1e-6) continue;
      const t = (times[i-1] + times[i]) / 2;
      const col = Math.floor(fromX + dx*t), row = Math.floor(fromY + dy*t);
      if (col < 0 || col > 2 || row < 0 || row > 2) continue;
      const slot = row * 3 + col;
      if (slot !== stroke.remove) stroke.remove = null;
      if (grid[slot] !== selected) {
        grid[slot] = selected;
        changed = true;
      }
    }
    stroke.x = x;
    stroke.y = y;
    if (changed) update();
  }

  function beginStroke(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.target.closest("button");
    if (!button) return;
    if (button.value) selectMaterial(button.value);
    if (!selected) {
      const slot = cells.indexOf(button);
      if (grid[slot] !== " ") toggleSlot(slot);
      return;
    }
    button.setPointerCapture(event.pointerId);
    const slot = cells.indexOf(button);
    stroke = {pointer:event.pointerId, remove:grid[slot] === selected ? slot : null};
    moveItem(event);
    paint(event);
  }

  board.addEventListener("pointerdown", beginStroke);
  get(".materials").addEventListener("pointerdown", beginStroke);
  get(".materials").addEventListener("click", event => {
    if (event.target.classList.contains("blank")) selectMaterial(null);
  });
  game.addEventListener("pointermove", event => {
    if (!event.isPrimary) return;
    moveItem(event);
    if (stroke?.pointer === event.pointerId) paint(event);
  });
  game.addEventListener("pointerup", event => {
    if (stroke?.pointer !== event.pointerId) return;
    paint(event);
    // A single click can remove a matching item. A drag only fills slots.
    if (stroke.remove !== null) toggleSlot(stroke.remove);
    stroke = null;
  });
  game.addEventListener("lostpointercapture", () => { stroke = null; });
  game.addEventListener("keydown", () => { carried.hidden = true; });
  const pageSize = 15;
  const pageCount = Math.ceil(recipes.length / pageSize);
  const [previous, next] = game.querySelectorAll(".recipe-pages button");
  let page = 0;
  document.querySelector("#recipe-count").textContent = `${recipes.length} recipes. ${recipes.length} facts.`;
  const shelf = recipes.map(item => {
    const button = addButton(".recipes", item.name, () => {
      selectMaterial(null);
      preview = preview === item ? null : item;
      grid.fill(" ");
      update();
      if (preview && found.has(item)) showAdvancement(item);
    });
    button.innerHTML = icon(item.name);
    button.dataset.name = item.name;
    return button;
  });

  function showPage(index) {
    page = index;
    const start = page * pageSize;
    get(".recipes").replaceChildren(...shelf.slice(start, start + pageSize));
    fillSlots(".recipes", pageSize);
    get(".recipe-pages span").textContent = `${page + 1} / ${pageCount}`;
    previous.disabled = page === 0;
    next.disabled = page === pageCount - 1;
  }
  previous.onclick = () => showPage(page - 1);
  next.onclick = () => showPage(page + 1);
  showPage(0);

  function update() {
    const pattern = shape(grid.join(""));
    match = recipes.find(item => shape(item.slots) === pattern);
    cells.forEach((cell, i) => {
      const empty = grid[i] === " ";
      const id = empty && preview && !match ? preview.slots[i] : grid[i];
      cell.innerHTML = id === " " ? "" : icon(id);
      cell.classList.toggle("guide", empty && id !== " ");
      const label = id === " " ? "Empty" : (empty ? "Hint, " : "") + materials[id];
      cell.setAttribute("aria-label", `Row ${Math.floor(i/3)+1}, column ${i%3+1}. ${label}`);
      cell.title = label;
    });
    shelf.forEach((button,i) => {
      const item = recipes[i];
      button.classList.toggle("found", found.has(item));
      button.setAttribute("aria-pressed", preview === item);
      button.setAttribute("aria-label", item.name + (found.has(item) ? ", discovered" : ""));
    });
    craft.disabled = !match;
    craft.innerHTML = match ? icon(match.name) : "";
    craft.setAttribute("aria-label", match ? "Craft " + match.name : "Output");
    get("#progress").textContent = found.size + " / " + recipes.length + " found";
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
    selectMaterial(null);
    const recipe = match;
    preview = null;
    const recipePage = Math.floor(recipes.indexOf(recipe) / pageSize);
    if (recipePage !== page) showPage(recipePage);
    if (!found.has(recipe)) {
      const item = recipe;
      found.add(item);
      // Keep the nine latest discoveries handy. Older facts stay in the book.
      const bar = get(".crafted");
      if (!bar.querySelector(".blank")) bar.firstElementChild.remove();
      const slot = bar.querySelector(".blank");
      const button = addButton(".crafted", item.name, () => showAdvancement(item));
      button.dataset.name = item.name;
      button.innerHTML = icon(item.name);
      slot?.replaceWith(button);
    }
    grid.fill(" ");
    update();
    showAdvancement(recipe);
    const result = get(`.crafted button[data-name="${recipe.name}"]`);
    (result || get(".book-toggle")).focus({preventScroll:true});
  };
  get(".book-toggle").onclick = event => {
    const book = get("#recipe-book");
    book.hidden = !book.hidden;
    event.currentTarget.setAttribute("aria-expanded", !book.hidden);
  };
  selectMaterial(null);
  update();
  document.querySelector(".cta").onclick = () => game.showModal();
  game.addEventListener("close", () => {
    stroke = null;
    selectMaterial(null);
    advancements.replaceChildren();
  });
  get(".game-close").onclick = () => game.close();
  game.onclick = event => { if (event.target === game) game.close(); };
})();
