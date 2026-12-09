# Editing Bottle photos: "optimise" (evaluated, researched 2026-12-07)

Part of the concept [Editing Bottle photos after upload](2026-12-07-photo-editing-concept.md), which records the owner's [decisions of 2026-12-07](2026-12-07-photo-editing-concept.md#decisions-owner-2026-12-07) and the sources.

| Kind | Option | Verdict for bottles on a dark amber Menu and an A5 print |
| --- | --- | --- |
| Crop / straighten | react-easy-crop rotation ([crop](2026-12-07-photo-editing-crop.md)) | **Worth it.** The biggest visible gain: tighter framing, upright bottle, consistent thumbnails. |
| Auto exposure / auto levels | Hand-rolled histogram stretch on canvas `getImageData` (no library needed) | Marginal. Phones expose well. Risky on dark bars: stretching a dim photo lifts noise. Not in v1. |
| Auto white balance | Gray-world on canvas | **Harmful.** It treats amber liquid and warm light as a colour cast and neutralises exactly the look the app wants. Never automatic. |
| Manual brightness / warmth | `CanvasRenderingContext2D.filter` (`brightness()`, `contrast()`, `saturate()`) | **Rejected (owner, 2026-12-07):** no brightness slider. Optional later in the concept. Works on `HTMLCanvasElement` on iOS Safari 18+, but **not** on `OffscreenCanvas` in Safari (MDN BCD: `OffscreenCanvasRenderingContext2D.filter` safari_ios = false), so it must render on a DOM canvas. |
| Sharpening | Unsharp mask (`pica` 10.0.3 has one; MIT, 16 KB gzip measured) | Not worth it. Phones already sharpen, and downscaling sharpens further. Over-sharpened labels look worse in print. |
| Resampling quality | `pica` vs canvas `imageSmoothingQuality = "high"` (iOS Safari 9.3+, MDN BCD) | Canvas is enough at a ≤2× downscale. Skip `pica`. |
| Format / compression | JPEG via canvas (today); WebP encoding through `@jsquash/webp` 1.5.0 (Apache-2.0, last release 2025-05-12, ≈ 126 KB gzip WASM, measured) | Stay **JPEG** for opaque photos. iOS Safari cannot encode WebP from a canvas (MDN BCD: `toBlob` WebP and `convertToBlob` WebP both `safari_ios: false`). For **transparent** photos, upload **PNG** (**Rejected (owner, 2026-12-07):** no transparent-PNG work) (supported by `toBlob`/`convertToBlob` everywhere); WebP via jSquash only if PNG sizes prove too big. |
| Server-side (.NET) | SixLabors.ImageSharp 4.1.4 (Six Labors Split License, verify), SkiaSharp, Magick.NET, NetVips 3.2.0 (MIT) | Rejected. It costs Active CPU, and the browser already does the work (ADR-0019). |
