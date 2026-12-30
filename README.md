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
| `github`, `linkedin` | Social profile links in the footer |
| `image`, `depth` | Paths to the photograph and its matching depth map |
| `height` | Portrait scale relative to the hero height. Increase it to zoom in. |
| `x`, `y` | Horizontal and vertical offsets. Positive values move right and down. Try increments of `0.01`. |
| `distortion` | Initial strength from `0` to `1`. The current default is `0.91`. |
| `logoAccent` | Logo distortion color. Choose `graphite`, `burgundy`, or `red`. |

Preview a logo color without editing the default by adding `?logo=burgundy` to the page URL.

### Site files

| File | Purpose |
| --- | --- |
| [index.html](index.html) | Page structure, navigation, and inline SVGs |
| [style.css](style.css) | Layout, typography, and responsive styles |
| [page.js](page.js) | Page controls, navigation, and footer interactions |
| [portrait.js](portrait.js) | Hero portrait, logo distortion, and shared WebGL effects |
| [ink.js](ink.js) | Shared ink texture and scroll transition |
| [scribble.js](scribble.js) | Cursor doodle, paper airplane, eyes, and ink transition |
| [footer.js](footer.js) | Footer portrait cutout and distortion |

## Replace the hero portrait

The site loads the finished image and depth map from `assets/`. You can skip this section if you already have a matching pair. The footer uses a separate photo and mask.

Choose a vertical JPEG or PNG with a centered face, a plain background, a little space above the hair, and the neck and shoulders in frame.

### 1. Set up the local tool

[prepare_portrait.py](prepare_portrait.py) generates a matching pair from one photo on your CPU. It expects the Depth Anything V2 Small ONNX model at `models/depth_anything_v2_small.onnx`. Git ignores `models/`, so a fresh clone needs a separate copy of the model.

Install the tool’s dependencies from the project folder on macOS or Linux.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install pillow numpy onnxruntime
```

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
ink.js
scribble.js
footer.js
favicon.svg
favicon.ico
apple-touch-icon.png
assets/
  portrait.jpg
  portrait_depth.png
  footer-color.jpg
  footer-mask.svg
  haze.m4a
  BarlowCondensed-Light.ttf
  BarlowCondensed-OFL.txt
  NotoSansTagalog-Regular.ttf
  NotoSansTagalog-OFL.txt
```

Keep original photos, `preview/`, `.venv/`, and `models/` out of the deployment. The repository includes `prepare_portrait.py` for future photo changes. You can omit it when publishing the static files.
