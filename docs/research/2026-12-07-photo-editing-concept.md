# Editing Bottle photos after upload: concept (researched 2026-12-07)

Question (owner, 2026-12-07): Owners must be able to crop a Bottle photo after upload. Is there a simple way to remove the background? Is there a good library to "optimise" the photo? Constraints: free hosting with no card (ADR-0002, ADR-0021), photo pipeline of ADR-0013 and ADR-0019, phone-first PWA (ADR-0018), and a parallel spec for up to 3 photos per Bottle with one main photo, all of which Autofill reads.

**Source caveat.** This session could reach the npm registry, NuGet, Apple's developer documentation and MDN's `@mdn/browser-compat-data` package. Versions, licences and publish dates come from the npm/NuGet registries, and browser support from Apple's Safari release notes and MDN compat data 8.1.12 (published 2026-12-03). Bundle sizes were **measured** here with esbuild (minified + gzip, React external). `huggingface.co`, `github.com` (API), `remove.bg`, `photoroom.com`, `cloudinary.com`, `web.dev` and `html.spec.whatwg.org` were **blocked**, so model licences and sizes, GitHub maintenance activity and vendor pricing rest on web-search snippets of those vendors' own pages; they are marked "(verify)". Nothing was tested on a real phone.

## Decisions (owner, 2026-12-07)

- **Crop after uploading, with a fixed 3:4 portrait frame**, rotation included: two-finger twist, a "Gerade richten" slider and a 90° button. Free-form crop is rejected.
- **Keep no original.** The crop replaces the photo under a new key and is final: no crop recipe, no "Zurücksetzen", no undo. Cropping again starts from the cropped photo, and the daily sweep deletes the uncropped one. Because nothing beside the photo is stored, no new ADR was needed (see [Fit with ADR-0013 and ADR-0019](#fit-with-adr-0013-and-adr-0019-a-new-adr-is-needed)).
- **No background removal and no transparent-PNG work**, in any form: no in-app button, no spike, no hosted API, no server-side model, no iPhone cut-out hint, no PNG uploads. Uploads stay JPEG.
- **No brightness slider and no automatic optimisation** (exposure, white balance, sharpening).
- **Library: `react-easy-crop`** 6.2.5, MIT, re-checked on npm on 2026-12-07.

## Recommendation

The owner decided on 2026-12-07 (see [Decisions](#decisions-owner-2026-12-07)): 1 is taken with a fixed 3:4 frame and an upload that replaces the photo; 2 and 4 are rejected; 3 is taken without the brightness slider.

1. **Crop and straighten in the browser with `react-easy-crop` 6.2.5** (MIT, 8 KB gzip, pinch-zoom and two-finger rotation). The editor opens as a full-screen step right after a photo is picked, and again from "Zuschneiden" on the edit page. The browser renders the crop into the existing ≤2000 px JPEG pipeline and uploads it as a **new key** (ADR-0013 unchanged in spirit).
2. **Rejected (owner, 2026-12-07):** keeping the original. The crop replaces the photo under a new key and the original is not kept. _Concept:_ **Keep the original.** Each Bottle photo stores the original's key, the shown (edited) key and the crop recipe (rectangle, rotation). Re-editing always starts from the original, never compounds JPEG losses, and **Autofill keeps reading the originals**, so editing can never make Autofill worse. This needs a new ADR (see below).
3. **No "optimise" library.** Phone cameras already handle exposure, white balance, sharpening and HDR better than any one-tap filter. For bottles, the gains come from cropping tightly and straightening, which step 1 covers. Automatic white balance is **harmful** here: gray-world correction would push amber whisky towards neutral grey or blue. At most, add one manual "Helligkeit" slider later if the owner misses it (rejected by the owner, 2026-12-07: no brightness slider). Keep JPEG: iOS Safari cannot encode WebP or AVIF from a canvas.
4. **Rejected (owner, 2026-12-07):** background removal in every form, including the iPhone cut-out hint and PNG uploads below; uploads stay JPEG. _Concept:_ **Background removal: not in v1 as an in-app button.** No option is both simple and clean. Some are free in-browser libraries that are copyleft (AGPL) or carry non-commercial model licences. Others are hosted APIs whose free tiers are too small or too low-resolution. What remains needs a 45–115 MB model download on a phone. Instead:
   - **v1, cheap:** let a background-free picture survive the upload. iPhones (iOS 16+) can "lift subject from background" in Photos and share it as a transparent PNG. Today `downscalePhoto` flattens every upload to JPEG, which turns the transparent area **black**. Keeping alpha (PNG upload when the source has transparency) makes the iPhone route work at no cost.
   - **Later, if the owner wants a button:** a spike with `@huggingface/transformers` 4.3.2 (Apache-2.0) and a permissively licensed segmentation model, lazy-loaded and tried on a real iPhone first. Ship it only if it runs acceptably there.

## Topics

- [1. Crop (required)](2026-12-07-photo-editing-crop.md)
- [2. Background removal (evaluated)](2026-12-07-photo-editing-background-removal.md)
- [3. "Optimise" (evaluated)](2026-12-07-photo-editing-optimisation.md)

## Proposed UX flow on the phone

1. **Take or pick** (unchanged camera screen). **Rejected (owner, 2026-12-07):** the hint. New hint under "Nur eine Flasche": "Tipp: Auf dem iPhone kannst du in Fotos das Motiv freistellen und hier auswählen."
2. **Zuschneiden** (new full-screen step, dark; built, opened only from "Zuschneiden", with a ±45° slider, "Abbrechen" instead of "Original verwenden" and a line that the original is not kept): the photo under a fixed 3:4 frame with the gold corner marks from the Autofill overlay. Pinch to zoom, drag to move, two-finger twist or a "Gerade richten" slider (±15°) to straighten, plus a 90° rotate button. A print-size warning appears if the crop gets too small. Buttons: "Übernehmen" (primary) and "Original verwenden".
3. **Upload**: **Rejected (owner, 2026-12-07):** uploading the original beside the edit; only the crop is uploaded, and it replaces the photo. _Concept:_ the original and the edited render are both uploaded (two `POST /api/photos` calls, ≤1 MB each). Autofill starts on the **original** key as today, so it can start before or during the crop step.
4. **Edit page**, per photo (**Rejected (owner, 2026-12-07):** the original, the saved recipe and "Zurücksetzen"; "Zuschneiden" starts from the photo as it is now) (works for each of the up to 3 photos): thumbnail plus "Zuschneiden", "Ersetzen", "Als Hauptfoto" (from the parallel spec) and "Löschen". "Zuschneiden" reopens step 2 on the **original**, with the saved recipe preloaded, so the handles sit where they were. "Zurücksetzen" goes back to the uncropped original.
5. **Rejected (owner, 2026-12-07):** **Later (optional):** "Hintergrund entfernen" as a toggle in step 2. The first use shows "Lädt Modell (≈ N MB, einmalig)" and then runs locally.

Offline: the editor needs no network, but saving does (ADR-0018 disables writes offline). The crop step must therefore stay usable offline only up to "Übernehmen", followed by the existing "Nur mit Verbindung möglich" hint.

## Fit with ADR-0013 and ADR-0019; a new ADR is needed

**Decided (owner, 2026-12-07): no ADR was needed**, because the original is not kept. A crop is a photo replacement under a new key, which ADR-0005, ADR-0013, ADR-0018 and ADR-0019 already cover. The changes listed below belonged to the rejected "keep the original" option and were not made.

Unchanged:

- Upload path: the browser downscales and posts to `POST /api/photos`, the API checks magic bytes, writes a random key and returns it (ADR-0019). The edited render is just another upload.
- Immutable random keys, public bucket, `immutable` cache headers. An edit always writes a new key, so the PWA's cache-first photo cache stays correct (ADR-0018).
- The orphan sweep: an edited key replaced by a newer edit stops being referenced and is swept after a day.

Changes, which call for **a new ADR, "Bottle photos are edited in the browser; the original is kept"**:

- **What a photo is.** It becomes a value with `Original` key, `Shown` key (equal to the original when unedited) and an optional `Crop` recipe (normalised rectangle, rotation degrees, later a `BackgroundRemoved` flag). With the 3-photo spec, a Bottle holds up to 3 of these, one marked main.
- **Who reads what.** The Menu, the hero, thumbnails and the A5 page read `Shown`. Autofill reads every photo's `Original` (amends ADR-0019's "Autofill reads by key").
- **Sweep.** "Referenced" means referenced as either the original or the shown key (amends ADR-0013's sweep rule).
- **Validation.** Replacing a photo's shown key takes a key that is stored and is neither the current shown key nor the original (extends `ReplacePhoto`'s `KeyReused`/`NotFound` rules).
- **Transparency.** `downscalePhoto` keeps PNG with alpha when the source has transparency, and JPEG otherwise. `Photo.Of` already accepts PNG and WebP, and QuestPDF draws PNG with alpha. The 4 MB `Photo.MaximumBytes` limit and the 4.5 MB Vercel body limit leave room for a ~1–3 MB PNG at 2000 px, but the "~1 MB" of ADR-0019 no longer holds for PNG, so lower the PNG side (e.g. 1500 px) if needed (verify sizes on real cutouts).
- **Storage budget.** A rough upper bound: 10 Owners × 40 Bottles × 3 photos × (1 MB original + ≤1 MB edit) ≈ 2.4 GB, about half of Neon's 5 GB Object Storage. Acceptable, but the ADR should state it. The alternative, storing only the recipe and cropping at display time, was considered and rejected: the print path and `<img>` thumbnails would both need render-time cropping, and Autofill would gain nothing.
- If background removal is added later, the ADR must also say where the model is served from: Hugging Face's CDN (third party, free), Neon's bucket (counts against the 5 GB monthly transfer: ~10 Owners × 2 devices × 45–115 MB ≈ 1–2.3 GB per model version), or the container (it would bloat the image and serve a >4.5 MB response). The model can't be precached by the service worker (ADR-0018 precaches only the shell).

None of this contradicts an ADR outright. It amends ADR-0013 (sweep, and what counts as referenced) and ADR-0019 (Autofill input, "~1 MB JPEG" for transparent photos).

## Open decisions for the owner

1. **Crop shape** (decided: fixed 3:4; free-form is rejected): fixed 3:4 portrait frame (consistent Menu and print; recommended) or free-form rectangle (`react-image-crop`)?
2. **Keep originals** (decided: rejected, the crop overwrites the photo under a new key): yes (recommended: lossless re-edit, Autofill unaffected, ≈ double photo storage) or overwrite with the edit?
3. **Background removal** (decided: rejected in every form): v1 only lets iPhone cut-outs through (recommended), or fund a spike for an in-app button (45–115 MB one-off model download per device; licence-clean model required)? If the spike goes ahead, where may the model be loaded from?
4. **Manual brightness/warmth slider** (decided: rejected): add it, or leave the colour to the camera (recommended for now)?

## Rough effort (agent-days, including TDD and Playwright)

| Slice | Effort |
| --- | --- |
| New ADR + `GLOSSARY.md` terms (e.g. _Original Photo_, _Shown Photo_) (rejected) | 0.5 |
| Domain/API/EF migration: photo = original + shown + recipe; sweep and validation rules; works per photo for the 3-photo spec (rejected; a replace operation remains) | 1.5–2 |
| Crop step with `react-easy-crop`, rendering into the existing pipeline, edit-page "Zuschneiden"/"Zurücksetzen" ("Zurücksetzen" rejected), Playwright flows | 2–3 |
| Alpha-preserving upload (PNG when transparent) + camera hint + print check of a transparent photo (rejected) | 0.5–1 |
| **v1 total** | **≈ 4.5–6.5** |
| Later: background-removal spike on a real iPhone (transformers.js + MIT model, WebGPU/WASM) (rejected) | 1–2 |
| Later: shipping it (lazy load, progress, model hosting, fallbacks) if the spike passes (rejected) | 3–4 |

## Not verified

- Model licences and file sizes on Hugging Face (BiRefNet_lite MIT ~115 MB fp16; RMBG-1.4 non-commercial ~44 MB quantised): huggingface.co was blocked; figures come from search snippets.
- GitHub maintenance activity (commits, open issues) of every library: the GitHub API was blocked. Maintenance status in the topic files relies on npm publish dates only.
- remove.bg, Photoroom and Cloudinary free tiers: vendor sites were blocked; search snippets only.
- Whether transformers.js background removal runs within memory on a mid-range iPhone (WebGPU on iOS 26+, WASM fallback earlier): needs a device test.
- Android: whether Google Photos/Samsung Gallery can save the subject cut-out as a transparent PNG file that a file picker offers.
- That canvas encoding composites transparent pixels onto black for JPEG (HTML spec; html.spec.whatwg.org was blocked). This is also the behaviour to expect from today's `downscalePhoto`.
- Real PNG sizes of 1500–2000 px bottle cut-outs.

## Sources

- npm registry (versions, dates, licences, tarballs): `react-easy-crop`, `react-image-crop`, `cropperjs`, `react-advanced-cropper`, `react-filerobot-image-editor`, `@imgly/background-removal` (LICENSE.md, README.md, CHANGELOG.md read from the 1.7.0 tarball), `@huggingface/transformers` 4.3.2, `onnxruntime-web` 1.31.1, `pica`, `@jsquash/webp`, `@mdn/browser-compat-data` 8.1.12 — https://registry.npmjs.org/
- NuGet registration API (SixLabors.ImageSharp, SkiaSharp, Magick.NET, NetVips) — https://api.nuget.org/v3/registration5-gz-semver2/
- Safari 26.0 release notes ("Added support for WebGPU", released 2025-09-15) and the 26.x/27.x index up to 27.3 beta (2026-11-16) — https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes
- RMBG-1.4 model card — https://huggingface.co/briaai/RMBG-1.4
- BiRefNet_lite ONNX — https://huggingface.co/onnx-community/BiRefNet_lite-ONNX
- remove.bg free usage — https://www.remove.bg/help/a/is-remove-bg-free-
- Photoroom API pricing — https://www.photoroom.com/api/pricing, https://docs.photoroom.com/getting-started/pricing
- Cloudinary AI Background Removal add-on — https://cloudinary.com/documentation/cloudinary_ai_background_removal_addon, https://cloudinary.com/documentation/developer_onboarding_faq_free_plan
- iOS subject lifting — https://www.macrumors.com/how-to/isolate-copy-share-photo-subjects-iphone-ipad/, https://www.macworld.com/article/790950/ios16-how-to-copy-the-subject-from-an-image.html
- Repo: `src/ClientApp/src/features/bottles/lib/downscalePhoto.ts`, `storePhoto.ts`, `ReplacePhoto.tsx`, `src/AmberRow.Domain/Photo.cs`, `Bottles/Bottle.cs`, `src/AmberRow.Infrastructure/Menus/Printing/MenuPageLayout.cs`, `PrintedMenuOptions.cs`, `docs/research/vercel-container-and-neon-constraints.md`
