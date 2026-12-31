(() => {
  const section = find(".bio");
  const copy = section.querySelector("p");
  const stage = section.querySelector(".bio-stage");
  const actions = stage.querySelector(".bio-actions");
  const close = actions.querySelector(".bio-close");
  const animate = () => motionAllowed.matches && !paused;
  let current, trigger, finish, busy = false;

  const minecraft = copy.querySelector('a[href="minecraft.html"]');
  let wiping = false;
  minecraft.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !animate()) return;
    if (wiping) return event.preventDefault();

    const layer = document.createElement("canvas");
    const ctx = layer.getContext("2d");
    if (!ctx) return;
    event.preventDefault();
    wiping = true;
    layer.className = "pixel-wipe";
    layer.setAttribute("aria-hidden", "true");
    const cols = layer.width = Math.ceil(innerWidth / 22);
    const rows = layer.height = Math.ceil(innerHeight / 22);
    const times = Array.from({length:cols*rows}, (_, i) =>
      (i % cols) / cols * .65 + Math.random() * .35);
    document.body.append(layer);

    // Start on the first painted frame so a busy click handler can't eat the sweep.
    const cover = 700, hold = 150, reveal = 600;
    let start;
    function draw(now) {
      start ??= now;
      const elapsed = now - start;
      const progress = elapsed / cover;
      const cleared = (elapsed - cover - hold) / reveal;
      if (elapsed >= cover) layer.style.backgroundColor = "white";
      ctx.clearRect(0, 0, cols, rows);
      times.forEach((at, i) => {
        if (at > progress || at < cleared) return;
        ctx.fillStyle = progress - at < .1 ? "#ff665c" : "#191817";
        ctx.fillRect(i % cols, Math.floor(i / cols), 1, 1);
      });
      if (cleared < 1 && animate()) return requestAnimationFrame(draw);
      requestAnimationFrame(navigate);
    }
    function navigate() {
      // Keep the cover until navigation commits, then clean up for Back.
      window.addEventListener("pagehide", () => {
        layer.remove();
        wiping = false;
      }, {once:true});
      location.assign(minecraft.href);
    }
    requestAnimationFrame(draw);
  });

  function enter(source) {
    if (current) return;
    trigger = source;
    current = document.getElementById(source.getAttribute("aria-controls"));
    const motion = current.id === "motion-note";
    section.classList.add("playing");
    copy.inert = true;
    stage.hidden = current.hidden = false;
    actions.hidden = false;
    actions.querySelector(".toss").hidden = !motion;
    close.querySelector("span").textContent = motion ? "Restore" : "Close";
    close.querySelector("path").setAttribute("d", motion
      ? "M5 2 1 6l4 4M1 6h9a4 4 0 0 1 0 8H7"
      : "M3 3l10 10M13 3 3 13");
    close.focus({preventScroll:true});
    section.scrollIntoView({block:"start", behavior:"instant"});
    if (motion) finish = playLetters(current);
    if (current.id === "logic-note") {
      finish = insideClick(current);
    }
  }

  async function restore() {
    if (!current || busy) return;
    busy = true;
    actions.hidden = true;
    if (finish) await finish();
    current.hidden = stage.hidden = true;
    section.classList.remove("playing");
    copy.inert = false;
    trigger.focus({preventScroll:true});
    current = finish = null;
    busy = false;
  }

  copy.querySelectorAll("button").forEach(control => {
    control.addEventListener("click", () => enter(control));
  });
  close.onclick = restore;
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && current) restore();
  });

  function playLetters(field) {
    const toss = stage.querySelector(".toss");
    const bounds = field.getBoundingClientRect();
    let width = bounds.width, height = bounds.height;
    let frame, held, previous, lastAction, start;
    const bodies = [...copy.querySelectorAll(".bio-word > span")].map((span,index) => {
      const box = span.getBoundingClientRect();
      const style = getComputedStyle(span);
      const node = document.createElement("span");
      node.textContent = span.textContent;
      node.setAttribute("aria-hidden","true");
      node.className = "falling";
      node.style.font = style.font;
      node.style.letterSpacing = style.letterSpacing;
      node.style.color = style.color;
      const x = box.left-bounds.left+box.width/2;
      const y = box.top-bounds.top+box.height/2;
      return {node,x,y,r:parseFloat(style.fontSize)*.36,
        vx:(Math.random()-.5)*180,vy:-Math.random()*140,angle:0,spin:Math.random()*5-2.5,
        delay:index*3+Math.random()*120};
    });

    function transform(b) {
      return 'translate('+b.x+'px,'+b.y+'px) translate(-50%,-50%) rotate('+b.angle+'rad)';
    }
    function render() {
      for (const b of bodies) b.node.style.transform = transform(b);
    }

    // Resolve overlaps and exchange normal velocity. A dragged glyph acts
    // as a fixed obstacle until released.
    function collide(a,b) {
      const dx=b.x-a.x, dy=b.y-a.y, reach=a.r+b.r;
      if (Math.abs(dx)>=reach || Math.abs(dy)>=reach) return;
      const d=Math.sqrt(dx*dx+dy*dy);
      if (!d || d>=reach) return;
      const nx=dx/d, ny=dy/d;
      const wa=a===held ? 0 : b===held ? 1 : .5, wb=1-wa;
      const gap=reach-d;
      a.x-=nx*gap*wa; a.y-=ny*gap*wa;
      b.x+=nx*gap*wb; b.y+=ny*gap*wb;
      const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if (speed<=0) return;
      const impulse=speed*(speed>65 ? 1.4 : 1);
      a.vx-=impulse*nx*wa; a.vy-=impulse*ny*wa;
      b.vx+=impulse*nx*wb; b.vy+=impulse*ny*wb;
    }

    function step(dt,now) {
      for (let i=0;i<bodies.length;i++) {
        const b=bodies[i];
        if (now-start < b.delay) continue;
        if (b!==held) {
          b.vy+=1650*dt;
          b.x+=b.vx*dt; b.y+=b.vy*dt; b.angle+=b.spin*dt;
        }
        for (let j=0;j<i;j++) {
          if (now-start >= bodies[j].delay) collide(b,bodies[j]);
        }
      }
      for (const b of bodies) {
        const r=b.r*1.15;
        if (b.x<r || b.x>width-r) {
          b.x=Math.max(r,Math.min(width-r,b.x));
          b.vx*=-.65;
        }
        if (b.y<r) { b.y=r; b.vy=Math.abs(b.vy)*.5; }
        if (b.y>height-r) {
          b.y=height-r;
          b.vy=b.vy>65 ? -b.vy*.52 : 0;
          b.vx*=.91; b.spin*=.85;
        }
      }
    }

    function tick(now) {
      if (!animate()) { frame=null; return; }
      const dt=Math.min(40,Math.max(0,now-previous))/1000;
      previous=now;
      const steps=Math.ceil(dt*120);
      for(let i=0;i<steps;i++) step(dt/steps,now);
      render();
      frame = now-lastAction < 5200 ? requestAnimationFrame(tick) : null;
    }
    function wake() {
      lastAction=performance.now();
      if (!frame && animate()) {
        previous=lastAction;
        frame=requestAnimationFrame(tick);
      }
    }
    function scatter() {
      for(const b of bodies) {
        b.vy=-Math.sqrt(height*3000)*(.48+Math.random()*.52);
        b.vx=(Math.random()-.5)*width;
        b.spin=Math.random()*12-6;
        if (!animate()) {
          b.x=b.r+Math.random()*(width-2*b.r);
          b.y=b.r+Math.random()*(height-2*b.r);
        }
      }
      render();
      wake();
    }
    toss.onclick=scatter;
    for (const b of bodies) {
      field.append(b.node);
      b.node.onpointerdown = e => {
        if (held) return;
        held=b;
        b.node.setPointerCapture(e.pointerId);
        b.vx=b.vy=b.spin=0;
        let x=e.clientX,y=e.clientY,time=e.timeStamp;
        b.node.onpointermove = event => {
          if (event.pointerId!==e.pointerId) return;
          const dt=Math.max(8,event.timeStamp-time);
          b.vx=Math.max(-1500,Math.min(1500,(event.clientX-x)*1000/dt));
          b.vy=Math.max(-1500,Math.min(1500,(event.clientY-y)*1000/dt));
          b.x=Math.max(b.r,Math.min(width-b.r,b.x+event.clientX-x));
          b.y=Math.max(b.r,Math.min(height-b.r,b.y+event.clientY-y));
          x=event.clientX; y=event.clientY; time=event.timeStamp;
          b.node.style.transform=transform(b);
          wake();
        };
        b.node.onlostpointercapture = event => {
          b.node.onpointermove=null;
          if (event.timeStamp-time>100) b.vx=b.vy=0;
          held=null;
          wake();
        };
      };
    }
    const resize = new ResizeObserver(() => {
      width=field.clientWidth;
      height=field.clientHeight;
      wake();
    });
    resize.observe(field);
    start=performance.now();
    render();
    if (animate()) wake();
    else scatter();

    return async () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      toss.onclick=null;
      if (animate()) {
        const rect=field.getBoundingClientRect();
        const spans=copy.querySelectorAll(".bio-word > span");
        await Promise.all(bodies.map((b,i)=>{
          const box=spans[i].getBoundingClientRect();
          const home={x:box.left-rect.left+box.width/2,y:box.top-rect.top+box.height/2,angle:0};
          return b.node.animate([{transform:transform(b)},{transform:transform(home)}],
            {duration:520,delay:i*1.6,easing:"cubic-bezier(.22,.8,.3,1)",fill:"forwards"}).finished;
        }));
      }
      bodies.forEach(b=>b.node.remove());
    };
  }

  // Use the actual letter position, including the current line wrap. The
  // surrounding text passes the camera much faster than the world inside it.
  function zoomThroughLetter(panel, letter, from, to, onFinish) {
    const bounds = panel.getBoundingClientRect();
    const text = copy.getBoundingClientRect();
    const glyph = letter.getBoundingClientRect();
    const em = parseFloat(getComputedStyle(letter).fontSize);
    const x = glyph.left + em*.27;
    const y = glyph.top + glyph.height/2 + em*.065;
    const width = bounds.width, height = bounds.height;
    const endRadius = Math.hypot(width,height)*.54;
    const ring = document.createElement("span");
    ring.className = "letter-ring";
    ring.style.color = getComputedStyle(letter).color;
    stage.append(ring);
    section.classList.add("zooming");
    letter.style.visibility = "hidden";
    copy.style.transformOrigin = (x-text.left)+"px "+(y-text.top)+"px";
    const machine = panel.querySelector(".machine");
    const machineBox = machine.getBoundingClientRect();
    const offsetY = bounds.top + height/2 - machineBox.top - machineBox.height/2;
    const labels = panel.querySelectorAll(".factory-title,.dispatch-tools");
    const start = performance.now();
    const duration = (to ? 1550 : 1020)*Math.abs(to-from);
    const ease = n => {
      const t = Math.max(0,Math.min(1,n));
      return t*t*(3-2*t);
    };
    let frame, progress = from;
    function clean() {
      cancelAnimationFrame(frame);
      section.classList.remove("zooming");
      ring.remove();
      letter.style.visibility = "";
      copy.style.transform = copy.style.transformOrigin = "";
      panel.style.clipPath = machine.style.transform = "";
      labels.forEach(label => label.style.opacity = "");
    }
    function draw(now) {
      const elapsed = Math.min(1,Math.max(0,now-start)/duration);
      progress = from + (to-from)*elapsed;
      const pan = ease(progress/.48);
      const dx = (bounds.left + width/2 - x)*pan;
      const dy = (bounds.top + height/2 - y)*pan;
      const cx = x-bounds.left+dx, cy = y-bounds.top+dy;
      // Interpolate magnification exponentially to keep the word readable
      // on approach, then let the rim sweep past the viewport edges.
      const scale = Math.pow(endRadius/(em*.165),ease(progress/.91));
      const rx = em*.165*scale, ry = em*.193*scale;
      copy.style.transform = 'translate('+dx+'px,'+dy+'px) scale('+scale+')';
      ring.style.left = cx+'px';
      ring.style.top = cy+'px';
      ring.style.width = (rx*2)+'px';
      ring.style.height = (ry*2)+'px';
      ring.style.boxShadow = '0 0 0 '+(.085*em*scale)+'px currentColor, inset 0 0 '+Math.min(80,rx*.32)+'px #46140080';
      panel.style.clipPath = 'ellipse('+rx+'px '+ry+'px at '+cx+'px '+cy+'px)';
      const depth = ease((progress-.28)/.72);
      labels.forEach(label => label.style.opacity = ease((progress-.7)/.24));
      machine.style.transform = 'translate('+ (cx-width/2)+'px,'+(cy-height/2 + offsetY*(1-depth))+'px) scale('+( .08+.92*depth )+')';
      if (elapsed < 1) frame = requestAnimationFrame(draw);
      else {
        clean();
        onFinish();
      }
    }
    draw(start);
    return () => { clean(); return progress; };
  }

  function insideClick(panel) {
    const get = selector => panel.querySelector(selector);
    const send = get(".dispatch-click");
    const change = get(".change-track");
    const status = get(".dispatch");
    const packet = get(".packet");
    const route = get(".route");
    const tools = [get(".press"), get(".lens")];
    const counter = get(".counter");
    const tracks = [get("#upper-track"), get("#lower-track")];
    const letter = [...trigger.querySelectorAll(".bio-word > span")].find(span => span.textContent === "o");
    let lane = 0, count = 0, frame, stopZoom;

    function chooseTrack() {
      panel.classList.toggle("lower", lane === 1);
      route.setAttribute("href","#"+tracks[lane].id);
      change.setAttribute("aria-label", lane ? "Switch track to upper" : "Switch track to lower");
      status.textContent = lane ? "Lower track ready for inspection." : "Upper track ready for stamping.";
    }
    function deliver() {
      count++;
      counter.textContent = String(count).padStart(3,"0");
      panel.classList.remove("running");
      panel.classList.add("delivered");
      tools[lane].removeAttribute("transform");
      status.textContent = "Click #" + count + (lane ? " inspected" : " stamped") + " and delivered.";
      send.disabled = change.disabled = false;
    }
    function dispatch() {
      const path = tracks[lane];
      const length = path.getTotalLength();
      const start = performance.now();
      panel.classList.remove("delivered");
      panel.classList.add("running");
      send.disabled = change.disabled = true;
      status.textContent = "A new click just arrived.";
      let phase = 0;

      function tick(now) {
        const elapsed = now-start;
        if (!animate() || elapsed >= 3200) return deliver();
        // Pause under the active tool before the envelope reaches the printer.
        const stop = lane ? .482 : .557;
        const progress = elapsed < 1400 ? elapsed/1400*stop :
          stop + Math.max(0,elapsed-2000)/1200*(1-stop);
        const point = path.getPointAtLength(length*progress);
        packet.setAttribute("transform", "translate("+point.x+" "+point.y+")");
        if (elapsed >= 1400 && elapsed < 2000) {
          if (phase === 0) {
            status.textContent = lane ? "Checking the details…" : "Stamping your request…";
            phase = 1;
          }
          const stroke = Math.sin((elapsed-1400)/600*Math.PI);
          tools[lane].setAttribute("transform","translate(0 "+stroke*(lane ? 35 : 30)+")");
        } else if (elapsed >= 2000 && phase !== 2) {
          tools[lane].removeAttribute("transform");
          status.textContent = "Printing your receipt…";
          phase = 2;
        }
        frame = requestAnimationFrame(tick);
      }
      tick(start);
    }

    counter.textContent = "000";
    chooseTrack();
    change.onclick = () => { lane = 1-lane; chooseTrack(); };
    send.onclick = dispatch;
    if (animate() && letter) {
      send.disabled = change.disabled = true;
      stopZoom = zoomThroughLetter(panel, letter, 0, 1, () => {
        stopZoom = null;
        dispatch();
      });
    } else dispatch();

    return async () => {
      const progress = stopZoom ? stopZoom() : 1;
      cancelAnimationFrame(frame);
      send.onclick = change.onclick = null;
      if (progress > 0 && animate() && letter) {
        await new Promise(resolve => zoomThroughLetter(panel, letter, progress, 0, resolve));
      }
      panel.classList.remove("running","delivered","lower");
      tools.forEach(tool => tool.removeAttribute("transform"));
    };
  }
})();
