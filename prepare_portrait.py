#!/usr/bin/env python3
"""Build the matching portrait and depth map locally from one photograph."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent
MODEL = ROOT / "models/depth_anything_v2_small.onnx"


def run_depth(img):
    # The model accepts dimensions divisible by its 14 pixel patch size.
    scale = 700 / max(img.size)
    size = tuple(max(14, round(n * scale / 14) * 14) for n in img.size)
    pixels = np.asarray(img.resize(size, Image.Resampling.LANCZOS), dtype=np.float32) / 255
    pixels = (pixels - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    tensor = pixels.astype(np.float32).transpose(2, 0, 1)[None]
    session = ort.InferenceSession(str(MODEL), providers=["CPUExecutionProvider"])
    depth = session.run(None, {"pixel_values": tensor})[0][0]
    if not np.isfinite(depth).all() or np.ptp(depth) == 0:
        raise ValueError("No depth detected. Try a portrait with a clear background.")
    normalized = (depth - depth.min()) / np.ptp(depth)
    out = Image.fromarray((normalized ** 2.5 * 255).astype(np.uint8))
    return out.resize(img.size, Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(3))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("photo", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "assets")
    args = parser.parse_args()
    with Image.open(args.photo) as source:
        img = ImageOps.exif_transpose(source).convert("RGB")
    img.thumbnail((2800, 2800), Image.Resampling.LANCZOS)
    depth = run_depth(img)
    args.output.mkdir(exist_ok=True, parents=True)
    # Finish encoding both files before replacing the live assets.
    with TemporaryDirectory(dir=args.output) as temp:
        photo = Path(temp) / "portrait.jpg"
        data = Path(temp) / "portrait_depth.png"
        img.save(photo, quality=92)
        depth.save(data)
        for file in (photo, data):
            file.replace(args.output / file.name)
    print(f"Updated portrait and depth map in {args.output}. Hard refresh the page.")


if __name__ == "__main__":
    main()
