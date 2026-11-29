# PDF generation for the Printed Menu (researched 2026-11-29)

Question (issue #6): how does the .NET 10 container render the **Printed Menu** as a PDF: A5 portrait, a **Cover Page** with the Cabinet name and a QR code to its Menu, one **Menu Page** per Bottle with its photo, no page numbers, and two actions ("whole Menu" and "this Menu Page only")? The library must be free for this non-commercial project and fit the Vercel container limits in `docs/research/vercel-container-and-neon-constraints.md`: request-driven, ~4 h Active CPU per month on Hobby, 4.5 MB response body unless streamed, up to 2 GB / 1 vCPU, ephemeral disk, cold starts.

**Source caveat.** `questpdf.com` and the GitHub API were unreachable from this session. Licence terms were read in full from the `LICENSE.md` **shipped inside the QuestPDF 2026.9.2 NuGet package** (identical to `LICENSE.md` on QuestPDF's `main`). API facts come from the package's XML docs. Versions come from the NuGet API. Render time, memory and file size were **measured** with throwaway prototypes in this session (4-core Linux VM, not Vercel; numbers are relative, not absolute). "(verify)" marks claims that rest on search snippets or inference.

## Recommendation

**Render server-side with QuestPDF (Community licence) in the existing container.** Draw the QR code as SVG with a dependency-free QR library, embed a **static** (not variable) classic-serif TTF such as EB Garamond, and cap image resolution with `ImageRasterDpi`. Both actions are the same document builder: "whole Menu" = Cover Page + all Menu Pages; "this Menu Page only" = one Menu Page. Snapshot-test the pages as PNGs.

Keep **browser print CSS** only as a cheap fallback (e.g. a print stylesheet on the Bottle page), not as the main path. **Reject headless Chromium** in this container.

Why: QuestPDF adds ~11 MB of native code, needs no system packages or fonts, rendered a 40-Bottle Menu in ~1.6 s CPU with ~40 MB extra memory and a ~1.6 MB PDF, and is byte-deterministic for snapshot tests. Headless Chromium adds ~270 MB+ of browser, used 0.4–1.1 GB of memory, had an 8.6 s first launch on a cold disk, and produced a **28 MB** PDF from WebP photos (2.8 MB for a single page), which breaks the 4.5 MB response limit.

## Comparison

|                                      | QuestPDF 2026.9.2                                                                                           | Headless Chromium (PuppeteerSharp 25.18.1 / Microsoft.Playwright 1.65.1)                                                                                          | Browser print CSS (client)                                                                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Licence                              | Community licence, free for individuals (revenue < USD 1M) — see below. Source-available, not OSI.          | Libraries MIT; Chromium BSD-style. Free.                                                                                                                          | Free.                                                                                                                                                         |
| Extra image size                     | ~11 MB native (`linux-x64`: `libquestpdf_skia.so` + `libquestpdf_qpdf.so`) + fonts (~0.6 MB per static TTF) | Chrome headless shell ~273 MB uncompressed + its system libs (`--with-deps`); Playwright also ships a Node driver (~144 MB for all platforms in the 229 MB nupkg) | none                                                                                                                                                          |
| System deps                          | glibc ≥ 2.27, libstdc++ only (`readelf`); no fontconfig. Musl build exists.                                 | nss, nspr, X/GTK libs etc.; `--no-sandbox` as root                                                                                                                | none                                                                                                                                                          |
| Cold path                            | first document ~200–250 ms (native load, font scan)                                                         | first launch 8.6 s on cold disk, ~240 ms warm                                                                                                                     | none on server                                                                                                                                                |
| 40-Bottle Menu (1600 px WebP photos) | 1.6 s wall / 1.8–2.2 s CPU, +40 MB WS, **1.6 MB PDF**                                                       | 2.2 s wall, 1.0–1.1 GB PSS (browser), **28 MB PDF**; with JPEG photos 0.5 s, 0.6–0.7 GB, 1.4 MB                                                                   | client CPU                                                                                                                                                    |
| Single Menu Page                     | 35–90 ms warm, 70 KB PDF                                                                                    | 0.4–0.6 s, 2.8 MB PDF (WebP) / 160 KB (JPEG)                                                                                                                      | —                                                                                                                                                             |
| Fonts                                | Registered from app files; `UseSystemFonts=false` for reproducible output; subset-embedded as CID TrueType  | `@font-face` data URLs; subset-embedded                                                                                                                           | depends on browser and OS; Safari iOS print control weak                                                                                                      |
| QR code                              | SVG via `.Svg(...)`                                                                                         | inline SVG                                                                                                                                                        | inline SVG                                                                                                                                                    |
| Exact A5, no page numbers            | `PageSizes.A5`, no footer = no numbers                                                                      | `@page { size: A5 }`, `PreferCSSPageSize`                                                                                                                         | `@page size` supported in Chromium/Firefox; Safari from 18.2 per caniuse (verify A5); user must untick "headers and footers" or browser adds URL/page numbers |
| Testability                          | `GenerateImages()` → PNG snapshots; byte-identical PDFs with fixed metadata; `Verify.QuestPDF` 3.1.0 (MIT)  | screenshot diffs via Playwright; PDF bytes not checked                                                                                                            | Playwright `page.pdf()` / screenshot of print media                                                                                                           |
| Fit with Vercel                      | good                                                                                                        | poor: memory, image size, cold start, response size                                                                                                               | no server cost; output not controlled                                                                                                                         |

## QuestPDF details

### Licence (Community, effective 6 July 2026, v3.0)

From the package's `LICENSE.md` (2026.9.2, published 2026-11-12 on NuGet):

- Dual-licensed; the Community licence is "a source-available commercial license … not an OSI-approved open-source license".
- Eligibility category 1, **Individual use**: "any individual using the Software for personal projects, including commercial projects, provided the individual's annual gross revenue from all sources does not exceed the threshold stated in category (6)" — USD 1,000,000. Amber Row is a private hobby project of one individual, so it qualifies. Note "from all sources": the owner's total income counts, not the app's.
- Category 5 (open-source projects) does **not** apply: the repo has no OSI licence.
- Self-certification, no keys, no audits by default; may ask for written confirmation at most once per 12 months. Losing eligibility gives a 90-day transition.
- Restrictions that matter here: don't remove QuestPDF's notices; don't build a competing general-purpose PDF service; don't use QuestPDF or its source as ML **training** data (ordinary use of code assistants is allowed). "Code generated by an AI coding tool or agent on behalf of an organisation is treated as written by a Developer of that organisation" (Developer count no longer affects tiers).
- The licence version shipped with a release governs that release; a later licence applies only if shipped with a later release you use. Re-read `LICENSE.md` on each major upgrade.
- Set once at startup: `QuestPDF.Settings.License = LicenseType.Community;`.
- Third-party summaries agree on the USD 1M threshold and the 6 July 2026 v3.0 date (https://www.questpdf.com/license/guide.html via search snippet, verify).

### Fonts and typography

- `QuestPDF.Settings.UseSystemFonts = false` makes output independent of the container's fonts ("minimal Docker images or serverless functions", XML docs). `FontDiscoveryPath` auto-registers `.ttf/.otf` shipped next to the app; or call `FontManager.RegisterFontFromStream` / `RegisterFontFromEmbeddedResource`. Embedded resources survive any publish layout.
- **Use static TTFs, not variable fonts.** Measured: Google Fonts' variable `EBGaramond[wght].ttf` was embedded as **Type 3** glyphs, the Bold/SemiBold weights did not get their own faces, and a single Menu Page was 194 KB. Static `EBGaramond-{Regular,Italic,SemiBold,Bold}.ttf` (from the EB Garamond project's repo, SIL OFL 1.1) embedded as subset **CID TrueType** with correct weights, and the page dropped to 70 KB. Umlauts and `·` rendered correctly.
- Candidate serifs (all OFL): EB Garamond, Cormorant Garamond, Libre Baskerville, Crimson Pro. Pick during the Claude Design pass; confirm a static cut exists.
- `ThrowOnMissingTextGlyphs` (enabled by default since 2026.9.0, per XML docs) throws a `DocumentDrawingException` on glyphs the font lacks, e.g. an emoji in a Bottle name. Decide whether to keep it or register a fallback font.

### Images and downscaling

- QuestPDF re-encodes photos for the PDF: target resolution = `ImageRasterDpi` × printed size (default 288 DPI); opaque images become JPEG at `ImageCompressionQuality` (default High), images with alpha become PNG. Per document via `DocumentSettings`, per image via `.WithRasterDpi()` / `.WithCompressionQuality()`.
- WebP input was decoded fine (stored photos are WebP per the Vercel research).
- Print sizing: a ~110 mm tall photo at 300 DPI needs ~1300 px; stored photos with a **long edge of ~1600 px** are enough. Larger stored photos only cost CPU (3000 px photos doubled render time with no size gain).
- 150 DPI halved both render time and PDF size vs 288 DPI. Suggest **~200–250 DPI** as default; decide by printing a sample.
- Avoid PNG photos with alpha (no JPEG recompression).

### QR code

- QRCoder 1.9.0 (MIT, 2026-11-19) works (`SvgQRCode`), but its `net6.0` asset pulls **System.Drawing.Common 6.0.0** transitively, which the dependency checks may flag.
- Alternative: **Net.Codecrete.QrCodeGenerator 3.2.1** (MIT, no dependencies) with SVG output (verify API name, e.g. `ToSvgString`). Either way pass SVG to QuestPDF's `.Svg(string)`: vector, crisp at any size.
- Use ECC level M or Q, ≥ 4 module quiet zone, ≥ 30 mm printed. The QR encodes the Menu URL of the Cabinet; that URL is a domain concern (ADR-0005 shallow URLs).

### Render time, memory, size (measured)

Prototype: Cover Page + N Menu Pages, A5, 15 mm margins, title, style line, 110 mm photo, a paragraph. Synthetic noisy photos (worst case for JPEG), WebP q80. QuestPDF 2026.9.2, .NET 10.0.114, Release build.

| Bottles / photo px / DPI      | Wall       | CPU       | Extra memory (WS) | PDF                 |
| ----------------------------- | ---------- | --------- | ----------------- | ------------------- |
| 1 page, cold (first document) | 200–250 ms | ~250 ms   | +30 MB            | 70 KB (static font) |
| 1 page, warm                  | 35–90 ms   | same      | +4 MB             | 70 KB               |
| 40 / 1600 / 288               | 1.6 s      | 1.8–2.2 s | +40 MB            | 1.6–1.8 MB          |
| 40 / 1600 / 150               | 0.85 s     | 1.0–1.3 s | +40 MB            | 0.84 MB             |
| 40 / 3000 / 288               | 3.0 s      | 3.3–3.6 s | +55 MB            | 1.7 MB              |
| 100 / 1600 / 288              | 3.8 s      | 4.0–4.5 s | +60 MB            | **4.2 MB**          |

- **Active CPU:** even 100 whole-Menu prints a month (~5 s each) is < 10 min of the ~4 h Hobby allowance. Vercel's 1 vCPU is slower than this VM (verify); still negligible.
- **Memory:** tens of MB on top of the app; nowhere near 2 GB.
- **4.5 MB response:** at 288 DPI the 100-Bottle Menu with noisy photos reaches 4.2 MB. Real photos compress better (verify), the owner has ~20 Bottles, and lower DPI halves size. Still: keep the default DPI ≤ 250, and add a test that asserts the whole Menu PDF for a realistic fixture stays well below 4.5 MB. Streaming (`GeneratePdf(Stream)` into the response) is possible, but whether QuestPDF writes incrementally and whether Vercel treats a chunked container response as "streamed" are both unconfirmed (verify).
- **Cold start:** first document pays ~200 ms for native load and font registration. Don't warm it at startup (keeps cold start short); the cost lands on the first print only.
- **Disk:** generate in memory; `Settings.TemporaryStoragePath` is only used by some operations (merge/edit) — point it at `/tmp` if needed (ephemeral disk is fine).

### Testability

- Same input → **byte-identical PDF** across runs when `DocumentMetadata.CreationDate`/`ModifiedDate` are fixed (measured). Without fixed dates, PDFs differ.
- `document.GenerateImages(new ImageGenerationSettings { RasterDpi = 96 })` → one PNG per page; also deterministic run to run (measured). Use these for visual snapshot tests of the Cover Page and a Menu Page.
- `Verify.QuestPDF` 3.1.0 (MIT) integrates QuestPDF with Verify snapshot tests and depends on `DeterministicPdf`. Cross-platform pixel identity (dev macOS vs CI Linux) is not guaranteed by anything found (verify); render snapshots in CI's Linux container only, or compare with a tolerance.
- Structural assertions without images: page count (1 + Bottles, or 1 for "this page only"), page size A5 (`pdfinfo`-style check via a PDF reader in tests), no text matching a page-number pattern, fonts embedded.
- QuestPDF Companion app (`ShowInCompanion`) gives live preview during development.
- E2E (Playwright, per requirements): click "whole Menu" / "this page only", assert `application/pdf` download and page count.

### Domain fit

- One builder: `PrintedMenu(Cabinet, IReadOnlyList<Bottle>)` → pages; "this Menu Page only" passes one Bottle and no Cover Page. Menu excludes Finished and Off-menu Bottles (GLOSSARY).
- Place it in Infrastructure behind an Application port (e.g. `IPrintedMenuRenderer`), so Domain/Application never reference QuestPDF and the renderer can be swapped.
- Light theme for print (requirements); German labels via the same i18n keys as the UI (the server needs access to them).

## Headless Chromium details

- PuppeteerSharp 25.18.1 and Microsoft.Playwright 1.65.1 (both MIT, published 2026-11-18). Playwright .NET bundles a Node.js driver; its 1.65.1 `browsers.json` pins Chromium / headless shell 159.0.8154.6. PuppeteerSharp talks CDP directly, no Node.
- Browser binaries must be baked into the image (download at runtime would hit ephemeral disk and every cold start). Headless shell measured at ~273 MB on disk, plus system libraries.
- Measured (PuppeteerSharp + local headless shell, PSS summed over browser processes): ~220–470 MB idle after launch, 0.4–0.7 GB for a whole Menu with JPEG photos, **1.0–1.1 GB with WebP**. First launch on a cold disk 8.6 s.
- Chrome embeds WebP photos **decoded and Flate-compressed** at full resolution: 2.8 MB for one page, 28 MB for 40 Bottles. JPEG photos pass through unchanged (1.4 MB for 40). So this path would also need server-side re-encoding/downscaling to JPEG.
- Vercel's own Puppeteer guidance targets Node functions with `@sparticuz/chromium` (verify for containers); none covers a .NET container.
- Advantage: HTML/CSS layout and one design language with the PWA. Not worth the cost here.

## Browser print CSS (fallback)

- A `@media print` stylesheet with `@page { size: A5 portrait; margin: … }` on the Menu Page view gives a zero-server-cost fallback.
- Weaknesses: browser headers/footers (URL, date, page numbers) unless the user disables them; font and colour rendering vary per browser; Safari supports `@page size` only from 18.2 per caniuse (verify A5 and iOS behaviour); "one simple action" becomes a print dialog.
- Client-side PDF libraries (`@react-pdf/renderer` 4.9.2, MIT, 2026-11-26) are a real alternative for zero server CPU, but they duplicate layout in the frontend, fetch all photos to the phone, and conflict with the server-side domain ownership of the Menu. Not recommended.

## Other options checked

- **PDFsharp / MigraDoc:** 6.2.4 is MIT, but **6.5.0's nuspec declares `AGPL-3.0-only`** (verify on docs.pdfsharp.net). Lower-level API, no Skia. Avoid.
- **SixLabors.ImageSharp** (if server-side resizing is ever needed): 3.2.x and 4.x fail Release builds without a Six Labors licence key/file (`SixLaborsLicenseKey` / `sixlabors.lic`), though the Split License grants Apache 2.0 to individuals under USD 1M. QuestPDF already downscales on output, so ImageSharp is not needed for this feature.
- **iText / IronPDF / Syncfusion:** AGPL or commercial; not evaluated.

## Open items

1. Exact print quality: print a sample at 200 / 250 / 288 DPI on the owner's printer.
2. Whether Vercel treats a chunked container response as streamed (> 4.5 MB); whether QuestPDF writes incrementally to a stream.
3. Render time on Vercel's 1 vCPU.
4. Cross-OS determinism of PNG snapshots.
5. Fallback-font policy for glyphs the serif lacks (`ThrowOnMissingTextGlyphs`).
6. QR library choice (QRCoder's System.Drawing.Common dependency vs Net.Codecrete).

## Sources

- QuestPDF 2026.9.2 package (licence, release notes, XML docs, natives): https://www.nuget.org/packages/QuestPDF/2026.9.2 ; https://api.nuget.org/v3-flatcontainer/questpdf/2026.9.2/questpdf.2026.9.2.nupkg
- QuestPDF `LICENSE.md` on main: https://raw.githubusercontent.com/QuestPDF/QuestPDF/main/LICENSE.md
- QuestPDF licence pages (search snippets only): https://www.questpdf.com/license/guide.html, https://www.questpdf.com/license/community.html, https://questpdf.com/pricing.html
- QRCoder 1.9.0 nuspec: https://api.nuget.org/v3-flatcontainer/qrcoder/1.9.0/qrcoder.nuspec
- Net.Codecrete.QrCodeGenerator: https://www.nuget.org/packages/Net.Codecrete.QrCodeGenerator
- Verify.QuestPDF 3.1.0: https://www.nuget.org/packages/Verify.QuestPDF
- Microsoft.Playwright 1.65.1 (nupkg `browsers.json`): https://www.nuget.org/packages/Microsoft.Playwright/1.65.1
- PuppeteerSharp 25.18.1: https://www.nuget.org/packages/PuppeteerSharp/25.18.1
- PDFsharp nuspecs: https://api.nuget.org/v3-flatcontainer/pdfsharp/6.5.0/pdfsharp.nuspec, https://api.nuget.org/v3-flatcontainer/pdfsharp/6.2.4/pdfsharp.nuspec
- SixLabors.ImageSharp 4.1.4 (LICENSE, build targets): https://www.nuget.org/packages/SixLabors.ImageSharp/4.1.4
- EB Garamond static TTFs and OFL: https://github.com/octaviopardo/EBGaramond12 ; variable cut: https://github.com/google/fonts/tree/main/ofl/ebgaramond
- `@react-pdf/renderer`: https://www.npmjs.com/package/@react-pdf/renderer
- `@page size` support: https://caniuse.com/mdn-css_at-rules_page_size, https://bugs.webkit.org/show_bug.cgi?id=15548
- Vercel Puppeteer guide (search snippet): https://vercel.com/kb/guide/deploying-puppeteer-with-nextjs-on-vercel
- Vercel limits: `docs/research/vercel-container-and-neon-constraints.md`
