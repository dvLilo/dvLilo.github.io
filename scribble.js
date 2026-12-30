function setupScribble(section) {
  const ball = section.querySelector(".scribble");
  const loops = ball.querySelector("g");
  const thread = ball.querySelector(".thread");
  let x, y, pointerX, pointerY, last, frame;
  let angle = 0;

  function draw(now) {
    const bounds = section.getBoundingClientRect();
    const px = pointerX - bounds.left;
    const py = pointerY - bounds.top;
    if (px < 0 || py < 0 || px > bounds.width || py > bounds.height) {
      hide();
      return;
    }
    const dx = px + 46 - x;
    const dy = py + 32 - y;
    const settled = Math.hypot(dx, dy) < .2;
    const ease = settled ? 1 : 1 - Math.exp(-12 * Math.max(0, now-last)/1000);
    last = now;
    x += dx*ease;
    y += dy*ease;
    angle = (angle + (dx*.42 + dy*.18)*ease) % 360;

    // The loose end stretches toward the pointer as the tangled core rolls.
    const u = px-x, v = py-y;
    const slack = Math.min(25, Math.hypot(u, v)*.36);
    ball.style.transform = `translate(${x}px,${y}px)`;
    loops.setAttribute("transform", `rotate(${angle})`);
    thread.setAttribute("d", `M0 0 C${u*.35} ${v*.4-slack} ${u*.73} ${v+slack} ${u} ${v}`);
    frame = settled ? null : requestAnimationFrame(draw);
  }

  function follow(event) {
    if (event.pointerType === "touch" || paused || !motionAllowed.matches) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!ball.classList.contains("following")) {
      const bounds = section.getBoundingClientRect();
      x = pointerX - bounds.left;
      y = pointerY - bounds.top;
      ball.classList.add("following");
      window.addEventListener("scroll", schedule, {passive:true});
    }
    schedule();
  }

  function schedule() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  function hide() {
    cancelAnimationFrame(frame);
    frame = null;
    ball.classList.remove("following");
    window.removeEventListener("scroll", schedule);
  }

  section.addEventListener("pointerenter", follow);
  section.addEventListener("pointermove", follow);
  section.addEventListener("pointerleave", hide);
  section.addEventListener("pointercancel", hide);
  window.addEventListener("blur", hide);
  motionAllowed.addEventListener("change", hide);
  button.addEventListener("click", hide);
}

setupScribble(find(".info"));

function setupTransition(surface) {
  const draw = createInk(surface);
  const footer = find("#contact");
  return () => {
    const rect = surface.getBoundingClientRect();
    const progress = (rect.bottom-footer.getBoundingClientRect().top)/rect.height + .5;
    draw(progress);
  };
}

function setupSketch(section) {
  const main = section.parentElement;
  const hero = section.previousElementSibling;
  const front = find(".ink-front");
  const drawTransition = setupTransition(front);
  const path = section.querySelector(".flight path");
  const plane = section.querySelector(".plane");
  const eyes = section.querySelector(".eyes");
  const pupils = eyes.querySelectorAll(".pupil");
  const length = path.getTotalLength();
  let pointer, frame, winkTimer;

  function paint() {
    frame = null;
    const moving = motionAllowed.matches && !paused;
    main.classList.toggle("pinned", moving);
    front.hidden = !moving;
    const rect = section.getBoundingClientRect();
    // The hero's bottom tracks the section's original position even while pinned.
    const flight = moving ? innerHeight/2 - hero.getBoundingClientRect().bottom : .35*rect.height;
    if (moving) drawTransition();
    const distance = length * Math.max(.04, Math.min(1, flight/rect.height));
    const point = path.getPointAtLength(distance);
    const previous = path.getPointAtLength(distance - 1);
    const heading = Math.atan2((point.y-previous.y)*rect.height, (point.x-previous.x)*rect.width);
    plane.style.left = point.x/10 + "%";
    plane.style.top = point.y/10 + "%";
    plane.style.rotate = heading + "rad";

    const box = eyes.getBoundingClientRect();
    const look = pointer || {x:rect.left+rect.width*point.x/1000, y:rect.top+rect.height*point.y/1000};
    const dx = look.x - box.left - box.width/2;
    const dy = look.y - box.top - box.height/2;
    const factor = moving ? box.width*.068 / Math.max(65, Math.hypot(dx,dy)) : 0;
    for (const pupil of pupils) pupil.style.translate = dx*factor+"px "+dy*factor+"px";
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      window.addEventListener("scroll", schedule, {passive:true});
    } else {
      window.removeEventListener("scroll", schedule);
    }
    schedule();
  }).observe(section);
  window.addEventListener("resize", schedule);
  motionAllowed.addEventListener("change", schedule);
  button.addEventListener("click", schedule);
  section.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    pointer = {x:event.clientX, y:event.clientY};
    schedule();
  });
  section.addEventListener("pointerleave", () => {
    pointer = null;
    schedule();
  });
  eyes.addEventListener("click", () => {
    clearTimeout(winkTimer);
    eyes.classList.add("winking");
    winkTimer = setTimeout(() => eyes.classList.remove("winking"), 450);
  });
  paint();
}

setupSketch(find(".info"));
