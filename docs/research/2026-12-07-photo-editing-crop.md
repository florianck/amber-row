# Editing Bottle photos: crop (required, researched 2026-12-07)

Part of the concept [Editing Bottle photos after upload](2026-12-07-photo-editing-concept.md), which records the owner's [decisions of 2026-12-07](2026-12-07-photo-editing-concept.md#decisions-owner-2026-12-07) and the sources.

| Option | Version / date | Licence | Size (measured, gzip) | Phone fit | Verdict |
| --- | --- | --- | --- | --- | --- |
| **react-easy-crop** | 6.2.5, 2026-11-09 | MIT | 8.0 KB JS + small CSS; 1 dep (`normalize-wheel`) | Pinch-zoom, drag, `rotation` with "mobile or multi-fingers gestures", arrow-key moves (`keyboardStep`). Fixed `aspect` frame; the image moves under it (the Instagram/iOS pattern). | **Recommended.** Best touch UX for a one-handed phone flow; fixed aspect gives consistent Menu thumbnails. |
| react-image-crop | 11.1.2, 2026-06-21 | ISC | 4.5 KB JS + CSS; no deps | Drag handles on a free or fixed-aspect rectangle; "touch enabled", "fully keyboard accessible". Rotation only through its `cropToCanvas(…, scale, rotate)` helpers, no gesture. EXIF orientation is left to the app. | Good fallback if the owner wants **free-form** crop rectangles. Handles are fiddly on a small screen. **Rejected (owner, 2026-12-07):** free-form crop. |
| cropperjs | 2.3.1, 2026-10-16 | MIT | 15.1 KB; web components (`@cropper/elements`) | Full-featured (rotate, zoom, free/fixed). Not React-native; wrapping web components adds glue code. | Rejected: double the size, no benefit over the two above. |

Not considered further: `react-advanced-cropper` (last release 0.20.1 on 2025-03-01, so 21 months without a release), `react-filerobot-image-editor` (still `5.0.0-beta.159`, pulls `styled-components`, `konva` and its own UI kit, which clashes with the restyled Base UI look of ADR-0011's stack), and Pintura (commercial).

Rendering the result needs no library: draw the original into an `HTMLCanvasElement` or `OffscreenCanvas` with translate/rotate/`drawImage`, then pass it to the existing `downscalePhoto` → JPEG step. `OffscreenCanvas.convertToBlob` works on iOS Safari since 16.4 and `createImageBitmap` since 15 (MDN BCD).

**Aspect.** The Menu row thumbnail is a fixed 46×62 px box with `object-cover` (≈ 3:4). The hero and the A5 photo area show the whole image with `object-contain`/`FitArea`. A fixed **3:4 portrait** frame makes thumbnails exact and the A5 pages consistent. Squat bottles (Metaxa) still fit, because the user zooms out. Open decision: fixed 3:4 or free crop. Decided: fixed 3:4 portrait; free crop is rejected.

**Print resolution check.** The A5 photo area is 290 pt high minus 38 pt padding ≈ 3.5 in. At `PhotoDpi = 250` that needs ≈ 875 px of height, so a crop that keeps at least half of a 2000 px photo is still print-sharp. The editor should warn below ~900 px tall ("Ausschnitt zu klein für den Druck").
