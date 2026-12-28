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

function setupSketch(section) {
  const path = section.querySelector(".flight path");
  const plane = section.querySelector(".plane");
  const eyes = section.querySelector(".eyes");
  const pupils = eyes.querySelectorAll(".pupil");
  const length = path.getTotalLength();
  let pointer, frame, winkTimer;

  function paint() {
    frame = null;
    const rect = section.getBoundingClientRect();
    const moving = motionAllowed.matches && !paused;
    // Keep the plane near the viewport as the section passes through it.
    const progress = moving ? (innerHeight/2 - rect.top)/rect.height : .35;
    const distance = length * Math.max(.04, Math.min(.99, progress));
    const point = path.getPointAtLength(distance);
    const ahead = path.getPointAtLength(distance + 1);
    const heading = Math.atan2((ahead.y-point.y)*rect.height, (ahead.x-point.x)*rect.width);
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
      schedule();
    } else {
      window.removeEventListener("scroll", schedule);
    }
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
