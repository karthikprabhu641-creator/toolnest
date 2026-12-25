# ToolNest

An all-in-one browser utility platform with practical tools for students,
developers, images, PDFs and everyday tasks. Every tool listed below is
fully functional — nothing is a mockup or placeholder.

## Running it

ToolNest's tools run in the browser and need no build step. There are no
configured paid-provider APIs, API keys, or server-side reminder services.
On-device notifications require the app to remain open; browser and hosting
providers may have their own terms and limits.

1. Unzip the project.
2. Open `index.html` directly in a browser, **or** serve the folder with any
   static file server for the best experience (service worker/PWA install
   only work over `http://localhost` or `https://`), e.g.:
   ```bash
   cd KE-Tools
   python3 -m http.server 8080
   # then open http://localhost:8080
   ```
3. Open the site and use the tools directly. No login or account is required.
   On supported browsers, ToolNest offers an install card on entry; choose
   **Install app** to use the browser's PWA installation prompt, or select
   **Don't show me again** when dismissing the card.
   The dashboard can pin and reorder Quick Access tools and hide dashboard
   categories. Resume Builder includes Classic, Modern, Minimal, Academic, and
   ATS-friendly templates, section visibility/reordering, and print page breaks.
   When a new app version is ready, choose **Update now** to reload or **Later**
   to keep working; an older installed version may reload once while switching
   to this update flow.
   Local reminders can be enabled in About ToolNest. Delivery depends on
   browser support and the app remaining open.

## Content protection

ToolNest discourages casual copying by disabling image context menus and
dragging, and preventing text selection in the main page. Form fields,
editable documents and code outputs remain selectable for tool use. These
browser-side measures cannot prevent saving assets through developer tools,
network requests, screenshots or other means; real access control requires
server-side restrictions.

## Static hosting

ToolNest is a static site with no build step and can be served from any static
host or local web server. Check your chosen host's plan, bandwidth limits, and
terms; ToolNest cannot guarantee that third-party hosting is free.

For Vercel, set the project Root Directory to `KE-Tools` when importing this
repository. Run the deployment command from the repository root:

```powershell
npx vercel deploy . --prod --project toolnest --yes
```

On the first run, sign in to Vercel and link the project when prompted. No
serverless functions or paid API credentials are required by the app.

## Local PDF Insights

PDF Studio groups the existing PDF workflows. PDF Text Insights extracts
selectable text in the browser and offers a lightweight extractive summary,
frequent terms, likely action-item cues, and matching passages with page
references. These are local text heuristics, not generative AI; verify
important details against the source. Scanned PDFs can be processed with the
existing OCR tool first.

## Local reminders and external requests

Notifications and reminders are scheduled on-device only. They are not sent
through a server or push provider and may not fire if the browser suspends or
closes ToolNest.

The API Request Composer only generates a code example; it does not contact the
URL. Running that generated code yourself may contact the endpoint and is
subject to that provider's terms or charges. Live weather, air-quality,
public-IP lookup, download testing, online translation, and cloud PDF AI calls
are not provided. Related utility tools now use local calculations or browser
connection estimates instead. Speech transcription uses the browser's own
recognition feature; some browsers may process audio through their service, so
review that browser's privacy terms.

Removing integrations from this source does not cancel third-party accounts or
subscriptions. If an older deployment was configured with AI or QStash
credentials, remove those environment variables and cancel any services in
their provider dashboards.

## Third-party libraries (loaded via CDN)

ToolNest is "mostly client-side" but some tools rely on
well-established open-source libraries that are loaded from CDNs at
runtime, rather than bundled in the ZIP (this environment could not reach
the internet to download and vendor them locally). This means:

| Library | Used by | CDN |
|---|---|---|
| **pdf-lib** | Merge, Split, Extract, Delete, Reorder, Rotate, Images→PDF | cdnjs.cloudflare.com/ajax/libs/pdf-lib |
| **PDF.js** | Page thumbnails, PDF→Images, local text extraction | cdnjs.cloudflare.com/ajax/libs/pdf.js |
| **pdfmake** | Write Document, PDF password protection | cdnjs.cloudflare.com/ajax/libs/pdfmake |
| **Tesseract.js** | Browser-based OCR | cdn.jsdelivr.net/npm/tesseract.js |
| **qrcodejs** | QR Generator | cdnjs.cloudflare.com/ajax/libs/qrcodejs |
| **JsBarcode** | Barcode Generator | cdnjs.cloudflare.com/ajax/libs/JsBarcode |

The Outfit and Sora interface fonts are bundled in `assets/fonts/` and load
locally; their SIL Open Font Licenses are included beside the font files.

Existing PDF operations and text extraction happen **in your browser**; their
files and extracted text are not uploaded. The first use needs internet access
to fetch these open-source scripts and (for OCR) the selected language data.
Those are library/data downloads, not paid API calls; they still use your
internet connection. If you want a fully offline build, download the libraries
above and replace the CDN `<script src="https://...">` tags in `index.html`
with local paths into the `libraries/` folder.

The PDF Editor adds text, highlights, drawn marks, signatures and images,
and can reorder or remove pages before export. Write Document supports common
inline formatting, headings and lists. PDF Compressor offers structural
rewriting or lossy page rasterization; rasterized text is no longer searchable.
Scan to PDF supports repeated in-page camera captures and multiple uploaded
photos. Arrange pages, rotate or remove individual scans, choose page size,
orientation, margins and image enhancement, and optionally add page numbers.
Camera access requires browser permission and a secure connection (HTTPS or
localhost). OCR runs locally using Tesseract.js, but downloads language data
the first time a language is used.
Password Protect PDF creates an encrypted PDF by rasterizing the source pages;
it does not preserve selectable text, forms, links, or mixed page sizes. Keep
the original document.
PDF Metadata Editor updates title, author, subject, keywords and creator.
PDF Watermark supports custom page ranges, placement, size, rotation, opacity
and color. PDF Page Numbering adds Arabic or Roman numerals, cover-page
omission, custom prefixes/suffixes, font choices, ranges and placement options.
For exact positioning, choose a preview page from the selected range and click
the desired area; that relative position is applied to every numbered page.
PDF outputs can be previewed in-app before downloading. Image, audio and video
tools show processed previews or playback controls alongside their results.
Generated files include a Share file action on browsers that support native
file sharing; otherwise, download the file and share it from your device.
Before sharing or downloading, edit the output filename; the generated file
extension is kept automatically. PDF-to-Images also supports a custom filename
prefix for individual or bulk page exports.

Audio tools use native browser audio APIs and process uploaded files locally.
The browser must support the uploaded format to decode it. Opus export depends
on the browser's MediaRecorder codecs, speech recognition availability varies
by browser, and vocal separation uses a basic stereo center/side technique
rather than AI stem separation.

Video tools also run locally. Editing exports are rendered in real time through
Canvas and MediaRecorder, so supported input/output codecs vary by browser.
Video-to-GIF is limited to 8-second clips, and screen recording requires browser
screen-capture permission.

Every other tool (all Student and Developer tools, image editing, and the
rest of Utilities) uses only native browser APIs (Canvas, Web Crypto,
FileReader) and needs no library at all.

## Logo

ToolNest uses the PWA artwork for browser/app icons and
`assets/toolnest-inside-logo.png` for the visible brand mark and install card.

## Project structure

```
KE-Tools/
├── index.html
├── manifest.json
├── service-worker.js
├── README.md
├── LICENSE
├── assets/            KE mark, favicon
├── css/                main, auth, dashboard, tools, components, responsive
├── js/                 app shell, router, storage, search, theme, favorites, recent, auth, utils
└── tools/
    ├── audio/          16 browser-local audio tools
    ├── video/          17 browser-local video tools
    ├── extra-tools.js  62 added tools across all categories
    ├── student/        8 tools, including a live resume builder with print-to-PDF export
    ├── developer/      11 tools
    ├── image/          6 tools
    ├── pdf/            PDF editing, writing, scanning, OCR and conversion tools
    ├── utilities/      10 tools
    └── games/          chess game, local rules engine and styles
```

Chess works offline in both local two-player and computer-opponent modes.

## Notes

- Light theme, favorites and recently-used tools are all
  saved to `localStorage` and persist between visits.
- The interface uses a warm papermorphism/papercut visual system with
  hard-edged paper shadows, cutout accents and textured light surfaces.
- Global search: press **Ctrl+K** (or tap the search bar / bottom-nav search
  icon on mobile).
- All image/PDF processing happens locally in-memory using Canvas /
  pdf-lib / PDF.js — files are not uploaded anywhere.
