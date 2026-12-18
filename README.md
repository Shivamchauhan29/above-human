# Above Human

[Open the study library](https://shivamchauhan29.github.io/above-human/)

Above Human organizes 45 study guides into eight career paths. Each stage includes a reading sequence and a practical checkpoint. The reader supports scrolling, page thumbnails, keyboard navigation, zoom and reading-position recovery.

The paths cover AI engineering, machine learning engineering, software development, data science, generative AI, AI agents, MLOps and retrieval-augmented generation.

## Run locally

Serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8000/). No dependency installation is needed.

## Deployment and data

GitHub Pages publishes the repository root from the main branch. The site uses relative asset paths so it works under the project URL. The PDF files are hosted by the public [Vercel deployment](https://above-human-notes-8dc2.vercel.app/) and are excluded from Git. If the file host changes, update the source URL in `app.js` and ensure the new server permits cross-origin requests from GitHub Pages.

The catalog and stage definitions live in `catalog.js`. Bookmarks, completion and reading positions are stored in browser local storage, independently for each origin. The interface uses Lucide icons. The reader uses the page offsets in `scans.js` to request individual embedded JPEGs over HTTP byte ranges. Each scan keeps its original PDF placement. The thumbnail directory is served alongside the PDFs on Vercel. When changing any PDF, regenerate the matching index and thumbnails before release. The PDF host must support HTTP 206 responses.

With Playwright and Chrome installed, run `node reader-startup.test.cjs https://shivamchauhan29.github.io/above-human/` to check loading, page jumps and resume behavior.

To rebuild the scan index for these 45 PDFs, install pypdf and libjpeg-turbo, then run `python3 tools/index_scans.py /path/to/public` from the repository root. The input folder must contain `pdf/1.pdf` through `pdf/45.pdf`. Use an empty output thumbnails folder when replacing source files. Publish `scans.js` alongside the reader and serve the generated `thumbs/` directory beside `pdf/`.
