# Limay Ducut — Frontend Developer

> I build both sides of the click.

A personal portfolio built with HTML, CSS, JavaScript, and WebGL. The portrait pairs a photograph with a depth map to create parallax, animated distortion, and a subtle reveal under the cursor. The site also features an animated LD emblem, Baybayin navigation marks, and an optional ambient soundtrack.

## Run locally

From the project folder, start a local server with Python 3.

```sh
python3 -m http.server 8139 --bind 127.0.0.1
```

Open [localhost:8139](http://127.0.0.1:8139/) and press `Ctrl+C` in the terminal when you're done. The site runs directly from the project files without a build step. Only the portrait preparation tool needs extra Python packages.

## Explore the page

| Control | What it does |
| --- | --- |
| Portrait | Move the pointer to shift perspective. Hover or tap to reveal part of the photograph. |
| Wave slider, bottom left | Adjust distortion from clear to fully distorted. Reload to restore the default. |
| “I build both sides of the click.” | Click or tap to reveal a live counter. |
| Equalizer, bottom right | Play or pause the looping soundtrack. Audio starts on request. |
| Explore | Open the navigation. Press `Esc` to close it. |
| Play or pause icon beside the music control | Pause or resume animation independently of the music. |

The portrait starts paused when the device requests reduced motion. If WebGL is unavailable, the site displays a static photograph.

## Customize the portfolio

Start with [profile.js](profile.js). Save your changes and refresh the browser.

| Setting | Purpose |
| --- | --- |
| `name`, `role`, `intro`, `email` | Hero lettering, role, clickable tagline, and contact links |
| `image`, `depth` | Paths to the photograph and its matching depth map |
| `height` | Portrait scale relative to the hero height. Increase it to zoom in. |
| `x`, `y` | Horizontal and vertical offsets. Positive values move right and down. Try increments of `0.01`. |
| `distortion` | Initial strength from `0` to `1`. The current default is `0.91`. |
| `logoAccent` | Logo distortion color. Choose `graphite`, `burgundy`, or `red`. |

Preview a logo color without editing the default by adding `?logo=burgundy` to the page URL.

For larger changes, edit [index.html](index.html) for the navigation, inline logo, and sections, [style.css](style.css) for the layout and typography, [page.js](page.js) for the navigation and controls, or [portrait.js](portrait.js) for the WebGL effects.

## Replace the portrait

Choose a vertical JPEG or PNG with a centered face, a plain background, a little space above the hair, and the neck and shoulders in frame.

### 1. Set up the local tool

Run these commands in a second terminal from the project folder. The examples use macOS or Linux.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install pillow numpy onnxruntime
```

[prepare_portrait.py](prepare_portrait.py) runs the bundled Depth Anything V2 Small model locally on the CPU. Keep `models/depth_anything_v2_small.onnx` in place.

### 2. Preview a new photo

Replace the example path with your photo's location. On macOS, you can drag a file into Terminal to insert its path.

```sh
.venv/bin/python prepare_portrait.py "/path/to/photo.jpg" --output preview
```

This creates a separate pair of files. Temporarily change these two lines in `profile.js` to view them.

```js
image: "preview/portrait.jpg",
depth: "preview/portrait_depth.png",
```

Refresh the page and drag the slider fully left to check the framing. Then check the effect at its default strength on desktop and mobile.

### 3. Use the new portrait

**Back up the current pair first** if you want to keep it. Running the script without `--output` replaces both files in `assets/`.

```sh
.venv/bin/python prepare_portrait.py "/path/to/photo.jpg"
```

Restore the paths in `profile.js` to `assets/portrait.jpg` and `assets/portrait_depth.png`. Hard refresh with `Cmd+Shift+R` on macOS or `Ctrl+Shift+R` on Windows and Linux.

## Publish

**The undistorted JPEG is public.** Visitors can open it directly or use the slider to reveal it. Choose a photograph you're comfortable sharing and confirm the public contact email in `profile.js`.

Use a static host with `index.html` at the root. Upload the following files, preserving the folder structure and both font licenses.

```text
index.html
style.css
profile.js
page.js
portrait.js
favicon.svg
favicon.ico
apple-touch-icon.png
assets/
  portrait.jpg
  portrait_depth.png
  haze.m4a
  BarlowCondensed-Light.ttf
  BarlowCondensed-OFL.txt
  NotoSansTagalog-Regular.ttf
  NotoSansTagalog-OFL.txt
```

Keep source photos, `preview/`, `.venv/`, `prepare_portrait.py`, and `models/` local. The browser only needs the finished portrait and depth map.
