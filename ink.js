// Seed the texture so the spread stays consistent when scrolling back.
function inkNoise() {
  const tile = new Float32Array(512 * 512);
  let seed = 37;
  const smooth = t => t*t*(3-2*t);
  for (let size = 128; size >= 4; size /= 2) {
    const count = 512 / size;
    const grid = Float32Array.from({length: count*count}, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed / 2147483648 - 1) * size ** .75;
    });
    for (let y = 0; y < 512; y++) {
      const row = Math.floor(y/size)*count;
      const next = (row+count) % grid.length;
      const v = smooth(y%size/size);
      for (let x = 0; x < 512; x++) {
        const a = Math.floor(x/size), b = (a+1)%count;
        const u = smooth(x%size/size);
        tile[y*512+x] += (1-v)*((1-u)*grid[row+a]+u*grid[row+b])
                         + v*((1-u)*grid[next+a]+u*grid[next+b]);
      }
    }
  }
  return tile;
}

// Assign each pixel a fixed point in the scroll when ink reaches it.
// Nearby dips in the field fill independently, then join into larger pools.
function inkArrival(width, height, horizontal = false) {
  const noise = inkNoise();
  const sample = (x,y) => noise[((y & 511) << 9) + (x & 511)];
  const arrival = new Float32Array(width*height);
  const scale = 860/(horizontal ? width : height);
  let first = 0;
  for (let y = 0; y < height; y++) {
    const rise = 1-y/height;
    const v = y*scale;
    for (let x = 0; x < width; x++) {
      const u = x*scale;
      const warp = sample(u*.58+170, v*.58);
      const grain = sample(u+warp*.7, v+warp*.45);
      const pools = sample(u*.43, v*.43+210);
      const spread = .006*grain + .007*pools + .0016*sample(u*3,v*3);
      if (horizontal) {
        // Let the pools expand leftward from the right edge of the story.
        const distance = 1-x/width;
        const time = distance*(1.65 + spread) + spread*.65;
        arrival[y*width+x] = time < .16 ? .16*Math.exp(time/.16-1) : time;
        continue;
      }
      // Keep a solid black area behind the incoming footer.
      const time = Math.min(rise*.91 + .16 + spread, rise*.91+.39+.001*grain);
      arrival[y*width+x] = time;
      first = Math.min(first, time);
    }
  }
  if (horizontal) return arrival;
  // Ease the earliest pools in from a completely clean page.
  for (let i = 0; i < arrival.length; i++) {
    if (arrival[i] < .48) {
      const t = (.48-arrival[i])/(.48-first);
      const time = .01 + .47*(1-t)/(1-first*t/.47);
      // Let ink reach the lower-left end of the flight path a little later.
      const x = (i%width)/width, rise = 1-Math.floor(i/width)/height;
      const delay = Math.max(0, 1 - 6*x*x - 7*rise*rise);
      arrival[i] = time + .23*delay*(1-time/.48);
    }
  }
  return arrival;
}

function createInk(surface, horizontal = false) {
  const ctx = surface.getContext("2d");
  let image, arrival, lastProgress;
  return progress => {
    if (progress < -.45 && !image) return;
    const rect = surface.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 1440/rect.width, 960/rect.height);
    const width = Math.round(rect.width*scale), height = Math.round(rect.height*scale);
    if (!image || surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
      image = ctx.createImageData(width, height);
      arrival = inkArrival(width, height, horizontal);
      if (horizontal) image.data.fill(23);
    } else if (lastProgress === progress) return;
    if (progress <= 0) {
      if (lastProgress > 0) ctx.clearRect(0,0,width,height);
      lastProgress = 0;
      return;
    }
    lastProgress = progress;
    for (let i = 0; i < arrival.length; i++) {
      image.data[i*4+3] = 128 + (progress-arrival[i])*24000;
    }
    ctx.putImageData(image, 0, 0);
  };
}
