const find = s => document.querySelector(s);
document.title = profile.name + " — Frontend Developer";
find("h1").textContent = profile.name;
find(".role").textContent = profile.role;
const intro = find(".intro");
find(".phrase").textContent = profile.intro;
let clicks = 0;
let returnTimer;
intro.addEventListener("click", () => {
  clicks += 1;
  const count = String(clicks).padStart(2, "0");
  find(".count").textContent = "// " + count + (clicks === 1 ? " click" : " clicks");
  find(".feedback").textContent = clicks + (clicks === 1 ? " click" : " clicks");
  intro.classList.add("show-code");
  clearTimeout(returnTimer);
  returnTimer = setTimeout(() => intro.classList.remove("show-code"), 2300);
});
const [givenName, ...surname] = profile.name.trim().split(/\s+/);
find(".signature span").textContent = givenName;
find(".signature span:last-of-type").textContent = surname.join(" ");
find(".github").href = profile.github;
if (profile.linkedin) find(".linkedin").href = profile.linkedin;
else find(".linkedin").hidden = true;
find("#contact [data-email]").textContent = profile.email + " ↗";
document.querySelectorAll("[data-email]").forEach(a => a.href = "mailto:" + profile.email);

// Share the header destinations and apply the same hover animation to both menus.
const footerNav = find("footer nav");
document.querySelectorAll("#links a:not([data-email])").forEach(link => footerNav.append(link.cloneNode(true)));

const motionAllowed = matchMedia("(prefers-reduced-motion: no-preference)");
document.querySelectorAll("nav a").forEach(link => {
  const label = link.textContent;
  link.setAttribute("aria-label", label);
  const letters = Array.from(label, character => {
    const letter = document.createElement("span");
    letter.textContent = character;
    letter.setAttribute("aria-hidden", "true");
    return letter;
  });
  link.replaceChildren(...letters);

  // Let each roll finish even if the pointer has already moved on.
  function roll() {
    if (!motionAllowed.matches || letters.some(letter => letter.getAnimations().length)) return;
    letters.forEach((letter, index) => {
      letter.animate(
        [{transform:"translateY(0)"}, {transform:"translateY(-100%)"}],
        {duration:340, delay:index * 21, easing:"cubic-bezier(.22,.68,.25,1)"}
      );
    });
  }
  link.addEventListener("pointerenter", event => {
    if (event.pointerType !== "touch") roll();
  });
  link.addEventListener("focus", () => {
    if (link.matches(":focus-visible")) roll();
  });
});

const menu = find(".menu");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "Close" : "Explore";
  find("header").classList.toggle("open", open);
}
menu.onclick = () => toggleMenu(!find("header").classList.contains("open"));
find("#links").onclick = () => toggleMenu(false);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && find("header").classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
const slider = find("#distortion");
slider.value = profile.distortion * 100;
slider.oninput = () => {
  profile.distortion = slider.valueAsNumber / 100;
  slider.setAttribute("aria-valuetext", slider.value + "%");
  slider.style.setProperty("--level", slider.value + "%");
};
slider.oninput();

const music = find("#soundtrack");
const musicButton = find(".music");
music.volume = .28;
function updateMusicButton() {
  const label = music.paused ? "Play ambient music" : "Pause ambient music";
  musicButton.classList.toggle("paused", music.paused);
  musicButton.setAttribute("aria-label", label);
  musicButton.title = label;
}
music.addEventListener("play", updateMusicButton);
music.addEventListener("pause", updateMusicButton);
musicButton.onclick = async () => {
  if (!music.paused) return music.pause();
  try {
    await music.play();
  } catch (error) {
    if (error.name === "AbortError") return;
    updateMusicButton();
    musicButton.title = "Music unavailable. Click to retry.";
    console.warn("Unable to play ambient music", error);
  }
};

function setupOrbitLogo(svg) {
  const group = () => document.createElementNS(svg.namespaceURI, "g");
  const tilt = group();
  tilt.classList.add("tilt");
  svg.append(tilt);

  // Each outline follows the same orbit a fraction of a second later.
  const layers = [];
  for (let i = 4; i >= 0; i--) {
    const layer = group();
    if (i) layer.classList.add("echo");
    for (const selector of ["#ld-left-base", "#ld-right-base"]) {
      const path = find(selector).cloneNode();
      path.removeAttribute("id");
      path.removeAttribute("fill");
      layer.append(path);
    }
    tilt.append(layer);
    layers.push({layer, index:i});
  }

  let animations = [];
  function orbit() {
    if (!motionAllowed.matches || animations.some(a => a.playState === "running")) return;
    animations = [];
    const compact = matchMedia("(max-width: 900px)").matches;
    const peak = compact ? 1.18 : 1.35;
    const spread = compact ? 12 : 38;
    for (const {layer, index} of layers) {
      const timing = {duration:1050, delay:index*42, easing:"cubic-bezier(.45,0,.23,1)"};
      animations.push(layer.animate([
        {transform:"rotate(0deg) scale(1)"},
        {transform:`rotate(180deg) scale(${peak})`, offset:.5},
        {transform:"rotate(360deg) scale(1)"}
      ], timing));
      Array.from(layer.children).forEach((path, i) => {
        const side = i ? 1 : -1;
        animations.push(path.animate([
          {transform:"translate(0,0)"},
          {transform:`translate(${side*spread}px,${-side*spread*.63}px)`, offset:.5},
          {transform:"translate(0,0)"}
        ], timing));
      });
      if (index) {
        const opacity = .86-index*.16;
        animations.push(layer.animate([0,opacity,opacity,0].map(value => ({opacity:value})), timing));
      }
    }
  }
  function steer(event) {
    if (event.pointerType === "touch" || !motionAllowed.matches) return;
    const box = svg.getBoundingClientRect();
    const x = (event.clientX-box.left)/box.width-.5;
    const y = (event.clientY-box.top)/box.height-.5;
    tilt.style.setProperty("--pitch", -y*55+"deg");
    tilt.style.setProperty("--yaw", x*55+"deg");
    tilt.style.setProperty("--roll", x*36+"deg");
  }
  function level() {
    tilt.removeAttribute("style");
  }
  svg.addEventListener("pointerenter", orbit);
  svg.addEventListener("pointerdown", orbit);
  svg.addEventListener("pointermove", steer);
  svg.addEventListener("pointerleave", level);
  svg.addEventListener("pointercancel", level);
  motionAllowed.addEventListener("change", () => {
    animations.forEach(animation => animation.cancel());
    level();
  });
}
setupOrbitLogo(find(".footer-logo"));

// Keep the light in the lettering even when the words are scaled or stacked.
function setupLetterLight(word) {
  let x = 0, y = 0, targetX = 0, targetY = 0;
  let strength = 0, active = false, frame, last, timer;

  function draw(now) {
    const dt = Math.max(0, (now-last)/1000);
    last = now;
    const follow = 1-Math.exp(-18*dt);
    x += (targetX-x)*follow;
    y += (targetY-y)*follow;
    strength += ((active ? 1 : 0)-strength)*(1-Math.exp(-(active ? 14 : 7)*dt));
    const settled = Math.abs(strength-Number(active)) < .005 &&
      (!active || Math.hypot(targetX-x,targetY-y) < .05);
    if (settled) strength = Number(active);
    word.style.setProperty("--light-x", x+"%");
    word.style.setProperty("--light-y", y+"%");
    word.style.setProperty("--light", strength);
    frame = settled ? null : requestAnimationFrame(draw);
  }
  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  function light(event) {
    if (!motionAllowed.matches) return;
    clearTimeout(timer);
    const box = word.getBoundingClientRect();
    targetX = 100*(event.clientX-box.left)/box.width;
    targetY = 100*(event.clientY-box.top)/box.height;
    if (!strength) {
      x = targetX;
      y = targetY;
    }
    active = true;
    wake();
  }
  function dim() {
    clearTimeout(timer);
    active = false;
    wake();
  }
  word.addEventListener("pointerenter", light);
  word.addEventListener("pointermove", light);
  word.addEventListener("pointerleave", event => {
    if (event.pointerType === "touch") timer = setTimeout(dim, 450);
    else dim();
  });
  word.addEventListener("pointercancel", dim);
  window.addEventListener("blur", dim);
  motionAllowed.addEventListener("change", dim);
}
document.querySelectorAll(".signature span").forEach(setupLetterLight);

// Drive each part of the footer from the distance it has entered the viewport.
function setupFooterEntrance(footer) {
  let frame;
  function update() {
    frame = null;
    const box = footer.getBoundingClientRect();
    const progress = (innerHeight - box.top) / Math.min(innerHeight, box.height);
    function stage(name, start, end) {
      const value = Math.max(0, Math.min(1, (progress-start)/(end-start)));
      footer.style.setProperty(name, value);
    }
    stage("--top-in", .03, .26);
    stage("--name-in", .36, .84);
    stage("--portrait-in", .25, .89);
    stage("--links-in", .78, .98);
  }
  function schedule() {
    if (!frame && motionAllowed.matches) frame = requestAnimationFrame(update);
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) window.addEventListener("scroll", schedule, {passive:true});
    else window.removeEventListener("scroll", schedule);
    schedule();
  }).observe(footer);
  window.addEventListener("resize", schedule);
  motionAllowed.addEventListener("change", schedule);
  schedule();
}
setupFooterEntrance(find("#contact"));

// Suspend the banner weather even when the rest of the hero is still visible.
new IntersectionObserver(([entry]) => {
  entry.target.classList.toggle("offscreen", !entry.isIntersecting);
}).observe(find(".craft-promo"));

// Smooth vertical wheel input while keeping continuous gestures responsive.
function setupWheelScroll() {
  const modalOpen = () => !!find("dialog[open]");
  let frame = null, position, target, lastTime, limit;
  let previousTime = -Infinity, rapidEvents = 0, velocity = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    previousTime = -Infinity;
    rapidEvents = 0;
  }

  function glide(now) {
    if (modalOpen()) return stop();
    const elapsed = Math.max(0, Math.min(50, now - lastTime));
    lastTime = now;
    // A critically damped spring softens the start of each notch and
    // carries velocity through repeated ticks without overshooting.
    const rate = rapidEvents >= 2 ? .048 : .016;
    const offset = position - target;
    const impulse = velocity + rate * offset;
    const decay = Math.exp(-rate * elapsed);
    position = target + (offset + impulse * elapsed) * decay;
    velocity = (velocity - rate * impulse * elapsed) * decay;
    if (Math.abs(target - position) < .5 || (position - target) * offset < 0) position = target;
    window.scrollTo({top:position, behavior:"instant"});
    frame = position === target ? null : requestAnimationFrame(glide);
  }

  window.addEventListener("wheel", event => {
    if (modalOpen() || !event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || !motionAllowed.matches || find(".motion").classList.contains("paused")) {
      stop();
      return;
    }

    const mode = event.deltaMode;
    const delta = event.deltaY;
    if (!delta || Math.abs(event.deltaX) >= Math.abs(delta)) return stop();

    // A wheel can report small or fractional pixels too. Shorten the
    // response only for a sustained stream of closely spaced small deltas.
    const gap = event.timeStamp - previousTime;
    previousTime = event.timeStamp;
    rapidEvents = mode === 0 && gap < 26 && Math.abs(delta) < 50 ? rapidEvents + 1 : 0;

    const distance = delta * (mode === 1 ? 18 : mode === 2 ? innerHeight : 1);
    if (frame === null) limit = document.scrollingElement.scrollHeight - innerHeight;
    if (frame === null || (target - position) * distance < 0) {
      position = target = scrollY;
      velocity = 0;
      lastTime = performance.now();
    }
    target = Math.max(0, Math.min(limit, target + distance));
    if (target === position) return stop();
    event.preventDefault();
    if (frame === null) frame = requestAnimationFrame(glide);
  }, {passive:false});

  for (const type of ["pointerdown", "touchstart", "keydown", "resize", "hashchange"]) {
    window.addEventListener(type, stop, {passive:true});
  }
  motionAllowed.addEventListener("change", stop);
}
setupWheelScroll();

// Move each oversized cover inside its fixed crop as the row crosses the viewport.
function setupWorkParallax() {
  const covers = document.querySelectorAll(".projects img");
  const motion = find(".motion");
  let frame = null;

  function update() {
    frame = null;
    if (!motionAllowed.matches || motion.classList.contains("paused")) return;
    const height = innerHeight;
    const boxes = Array.from(covers, image => image.parentElement.getBoundingClientRect());
    boxes.forEach((box, index) => {
      if (box.bottom < 0 || box.top > height) return;
      const position = Math.max(0, Math.min(1, (box.top + box.height / 2) / height));
      covers[index].style.setProperty("--drift", -21.8 * position + "%");
    });
  }

  function schedule() {
    if (frame === null) frame = requestAnimationFrame(update);
  }

  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      window.addEventListener("scroll", schedule, {passive:true});
      schedule();
    } else {
      window.removeEventListener("scroll", schedule);
    }
  }).observe(find(".projects"));
  window.addEventListener("resize", schedule);
  motionAllowed.addEventListener("change", schedule);
  motion.addEventListener("click", schedule);
}
setupWorkParallax();
