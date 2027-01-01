(() => {
  // Sample case studies. Each section includes a heading, description and one or more local files.
  const projects = {
    hue: {
      overview: "A playground for mixing digital pigments. Drag across the canvas to pull colors together, then tune the speed and viscosity to change how the ink moves.",
      tools: "WebGL, JavaScript, GLSL", year: 2026,
      gallery: [
        {title: "A splash of color",
         description: "The opening screen gives the ink the entire canvas. The experiment number and title sit over the color, leaving the shape of the pigment visible behind the type.",
         files: ["hue-1.jpg"]},
        {title: "Mixing the ink",
         description: "Flow speed changes how quickly the pigment travels. Viscosity controls how long a stroke holds its shape before blending into the next one.",
         files: ["hue-2.jpg"]},
        {title: "Touch controls",
         description: "On a phone, the experiment opens with a full-width preview. The two settings sit above the Play button so you can adjust them with one hand.",
         files: ["hue-mobile-1.jpg", "hue-mobile-2.jpg"]}
      ]
    },
    stride: {
      overview: "A running shoe storefront built around the product. Shoppers can move from a collection to a color and size selection without losing sight of the shoe.",
      tools: "Shopify, Liquid, JavaScript", year: 2026,
      gallery: [
        {title: "The collection",
         description: "One shoe fills the opening frame. A single link takes runners straight to the collection, with the color and silhouette already in view.",
         files: ["stride-1.jpg"]},
        {title: "Choosing a size",
         description: "The product page keeps the selected color beside the size options. A shopper can check the shoe and pick a size before adding it to the bag.",
         files: ["stride-2.jpg"]},
        {title: "A smaller storefront",
         description: "The mobile layout stacks the photograph and size picker. The main action spans the width of the screen, leaving room for a thumb on either side.",
         files: ["stride-mobile-1.jpg", "stride-mobile-2.jpg"]}
      ]
    },
    form: {
      overview: "A seasonal lookbook for a fashion studio. Full-bleed photography sets the pace, with individual looks opening into a quieter view of each piece.",
      tools: "Next.js, TypeScript, Sanity", year: 2026,
      gallery: [
        {title: "Summer campaign",
         description: "The opening photograph sets the palette for the season. A small collection index lets visitors move between campaigns while keeping the image in focus.",
         files: ["form-1.jpg"]},
        {title: "Inside the lookbook",
         description: "Each look has its own number. The editorial direction and season sit beside the photograph, with a direct path to the individual pieces.",
         files: ["form-2.jpg"]},
        {title: "Portrait layouts",
         description: "On mobile, the tall crop preserves the styling from the original shoot. The collection title moves below the photograph to keep the model in view.",
         files: ["form-mobile-1.jpg", "form-mobile-2.jpg"]}
      ]
    },
    stillwater: {
      overview: "A guide to lakeside stays in the Dolomites. The booking flow pairs cabin photography with guest counts and dates so visitors can plan a stay from one screen.",
      tools: "Vue, Nuxt, Node.js", year: 2025,
      gallery: [
        {title: "Finding a stay",
         description: "A lakeside photograph introduces the Dolomites before visitors choose a cabin. The destination stays visible as they browse the collection.",
         files: ["stillwater-1.jpg"]},
        {title: "Planning the trip",
         description: "The cabin view puts the length of stay and guest count next to the photograph. Both choices are visible before a visitor checks availability.",
         files: ["stillwater-2.jpg"]},
        {title: "Planning on the go",
         description: "The mobile view moves from a landscape preview to a compact trip summary. The booking action sits just below the details it depends on.",
         files: ["stillwater-mobile-1.jpg", "stillwater-mobile-2.jpg"]}
      ]
    },
    sala: {
      overview: "A residential interiors archive. Each space has a photographic introduction followed by the floor area, location and plans, all managed by the studio.",
      tools: "WordPress, PHP, CSS", year: 2025,
      gallery: [
        {title: "The studio",
         description: "Sunlight and the warm tones of the room carry through to the page background. A simple interiors index leads into the residential archive.",
         files: ["sala-1.jpg"]},
        {title: "Inside Casa Sol",
         description: "The project page pairs a view of the room with its location and floor area. Visitors can open the plans to see how the room fits into the home.",
         files: ["sala-2.jpg"]},
        {title: "A pocket archive",
         description: "The narrow layout gives the room a taller crop. Location and floor area stay together in a short table above the link to the plans.",
         files: ["sala-mobile-1.jpg", "sala-mobile-2.jpg"]}
      ]
    },
    notes: {
      overview: "A fragrance collection that lets visitors explore a scent through its ingredients. The detail view brings the notes, bottle and volume options together.",
      tools: "Figma, GSAP, JavaScript", year: 2025,
      gallery: [
        {title: "Choosing a bottle",
         description: "The phone layout keeps the bottle centered and places its notes and sizes in two rows. The purchase button follows the selection.",
         files: ["notes-mobile-1.jpg", "notes-mobile-2.jpg"]},
        {title: "The collection",
         description: "A single bottle introduces the fragrance range. The soft background picks up the color of the glass and keeps the label legible.",
         files: ["notes-1.jpg"]},
        {title: "Exploring a scent",
         description: "The detail page groups the fragrance notes with the available volumes. Visitors can compare bottle sizes while reading about the scent.",
         files: ["notes-2.jpg"]}
      ]
    }
  };

  const dialog = document.querySelector("#project");
  const cards = [...document.querySelectorAll("[data-project]")];
  const media = dialog.querySelector(".project-media");
  const nextProject = dialog.querySelector(".project-next");
  let current;

  function clearMedia() {
    for (const video of media.querySelectorAll("video")) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    media.replaceChildren();
  }

  function renderGallery(gallery) {
    clearMedia();
    gallery.forEach(({title, description, files}, index) => {
      const figure = document.createElement("figure");
      const group = document.createElement("div");
      const caption = document.createElement("figcaption");
      const heading = document.createElement("h3");
      const text = document.createElement("p");
      heading.textContent = title;
      text.textContent = description;
      caption.append(heading, text);
      files.forEach((file, i) => {
        const label = files.length > 1 ? title + " " + (i + 1) : title;
        const isVideo = /\.(mp4|webm|mov)$/i.test(file);
        const asset = document.createElement(isVideo ? "video" : "img");
        if (isVideo) {
          asset.controls = true;
          asset.playsInline = true;
          asset.preload = "metadata";
          asset.setAttribute("aria-label", label);
        } else {
          asset.alt = label;
          asset.loading = index ? "lazy" : "eager";
        }
        asset.src = "assets/work/" + file;
        group.append(asset);
      });
      figure.append(group, caption);
      media.append(figure);
    });
  }

  function openProject(index) {
    current = index;
    const card = cards[index];
    const project = projects[card.dataset.project];
    dialog.dataset.layout = card.dataset.project;
    dialog.querySelector(".project-number").textContent =
      `Selected work　/　Concept ${String(index + 1).padStart(2, "0")}`;
    dialog.querySelector("h2").textContent = card.textContent;
    dialog.querySelector(".project-details p").textContent = project.overview;
    dialog.querySelector(".project-role").textContent = card.parentElement.lastChild.textContent;
    dialog.querySelector(".project-tools").textContent = project.tools;
    dialog.querySelector(".project-year").textContent = project.year;
    nextProject.textContent = "Next project　/　" + cards[(index + 1) % cards.length].textContent + " →";
    renderGallery(project.gallery);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector(".project-close").focus({preventScroll:true});
  }

  cards.forEach((card, index) => card.onclick = () => openProject(index));
  nextProject.onclick = () => openProject((current + 1) % cards.length);
  dialog.querySelector(".project-close").onclick = () => dialog.close();
  dialog.addEventListener("close", clearMedia);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
})();
