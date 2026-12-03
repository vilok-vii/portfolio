# Vilmos Horváth — Portfolio

Portfolio built with [Jekyll](https://jekyllrb.com/), which GitHub Pages builds automatically on every push.

## URLs

| Address | Page |
| --- | --- |
| `/` | Home: intro (who I am, what I do), selected work |
| `/portfolio/` | Old address; redirects to the selected work on the home page |
| `/projects/` | List of all projects, newest first |
| `/projects/<slug>/` | Individual project page |
| `/about/` | About |
| `/chimera/` | CHIMERA, a voice synthesizer that speaks and sings Hungarian (a built copy; see below) |

Old links that start with `/en/` or `/hu/` are forwarded to the same page without the prefix (see `404.html`).

## Where things live

```
_config.yml           Site settings (base URL, project URLs)
_data/text.yml        All interface text (nav, buttons, labels, …)
_layouts/             Page templates
	default.html      Header (navigation), footer
	home.html, projects.html, about.html, project.html
_projects/            One Markdown file per project
index.html            Home page (picks the home layout)
about/, projects/     Tiny files that pick a layout for each page
css/style.css         All styles; palette and grain at the top
assets/images/        Images (noise.png = grain texture)
assets/images/buddy/  Pixel character on the home page (idle and talking frames, speech bubble; drawn at 5x/6x)
assets/files/         Downloads; the Resume link in the navigation opens Vilmos_Horvath_Resume.pdf
js/site.js            Mobile menu, dark mode toggle, tooltips
js/doodle.js          Drawing with the right mouse button
js/font-tool.js       Live font and size tool, only after ?fonts
404.html              Not-found page; forwards old /en/ and /hu/ links
chimera/              Built CHIMERA web app (Hungarian), copied from the chimera-vocal-synth fork
```

## CHIMERA

`chimera/` is a build product, not edited by hand. To update it, in a checkout of
`vilok-vii/chimera-vocal-synth` (Rust with the `wasm32-unknown-unknown` target, and Bun):

```sh
CHIMERA_BASE=/portfolio/chimera/ bun run build
rm -rf ../portfolio/chimera && cp -r dist ../portfolio/chimera
rm -rf ../portfolio/chimera/data && find ../portfolio/chimera -name '*.map' -delete
```

The English pronouncing dictionary (`data/`) and source maps are left out: the site reads
Hungarian from its spelling.

## Colours and grain

At the top of `css/style.css`:

- `--blue`, `--yellow`, `--red`: the three colours the site revolves around. Blue is the accent (buttons, borders, focus rings; text accents use a deeper blue, `--accent-strong`, since plain blue is too faint as text), yellow is the header, red (`--deco`) is for decorations like bullets, placeholders and drawings.
- `--cream`, `--ink`: neutral page background and text colour.
- All other colours (backgrounds, lines, tints, buttons) are derived from these, so changing them restyles the whole site.
- `--header-bg`, `--header-text`, `--header-accent`: colour of the header bar, its text and the current-page underline (yellow with dark text and a red underline; a dark muted yellow in dark mode).
- `--grain-opacity`: strength of the film-grain texture (`assets/images/noise.png`) laid over the page. `0` turns it off.
- Dark-mode colours are in the `:root[data-theme="dark"]` block just below. The site starts in light mode; visitors switch with the moon/sun button in the header, and their choice is remembered.

## Trying out fonts (font tool)

Open any page with `?fonts` at the end of the address (for example `https://vilok-vii.github.io/portfolio/?fonts`). A round "A" button appears in the bottom right corner; it opens a panel with a row for every kind of text on the site (header name, navigation, headline, page titles, labels, body text, the paper, tags, buttons, captions and so on). Each row has a font field, a size in pixels, Bold and Capitals buttons, and a button to go back to the site's own style. Point at a row to outline that text on the page. Changes show live and are kept in your browser while you move between pages. Visitors never see the tool.

- The font field suggests the site's fonts and a few more; any other Google Font can be typed in by name and is loaded when picked (the field turns red if Google Fonts does not have it).
- **Copy** puts the changes on the clipboard as CSS rules, ready to paste into `css/style.css` (or send them to whoever edits the site).
- **Reset** goes back to the site's real fonts.
- **Turn off** resets and hides the tool again (so does `?fonts=off`).

The tool lives in `js/font-tool.js` and the "Font tool" block at the end of `css/style.css`.

## Changing text

- Navigation, buttons, headings and other interface text: edit `_data/text.yml`.
- A project's text: edit its file in `_projects/`.

## Tooltips

Hovering (or tabbing to) a word can show a small custom window. The name in the home intro uses it; its text is `name_tip` in `_data/text.yml`. To add one elsewhere:

```
<span class="tip" tabindex="0" aria-describedby="my-tip">word<span class="tip__box" role="tooltip" id="my-tip">Tooltip text</span></span>
```

Give each tooltip its own `id`. It opens above its word, or below when the header would cover it. A line break in the text (`\n` in `_data/text.yml`) starts a new line in the tooltip. Escape closes an open tooltip.

## Doodling

With a mouse, visitors can hold the right button and drag anywhere to draw (`js/doodle.js`). Drawings scroll with the page and pass under the header. On the home page, the parts of a line drawn on a project image stick to that image (they grow and tilt with it on hover and stop at its edges); the parts beside it stay on the page and pass under the image. They stay until the page is reloaded or left, or until the eraser button that appears in the bottom left corner clears them. A right-click without dragging still opens the browser menu where the browser allows it (Windows); Shift + right-click always does. Touch screens are left out. To remove it: delete `js/doodle.js`, its `<script>` line in `_layouts/default.html` and the "Doodling" block at the end of `css/style.css`.

## Adding a project

1. Copy a file in `_projects/` and give it a new name, e.g. `my-game.md`. The file name becomes the URL: `/projects/my-game/`.
2. Fill in the front matter (between the `---` lines):
	- `title`, `summary`, `role`: text shown on cards and the project page
	- `order`: position in lists and previous/next links (1 = first)
	- `category`: `tech-design`, `game-design`, `ui-ux` or `creative` (labels come from `_data/text.yml`; add new ones there)
	- `year`, `tools`, `featured` (`true` = also shown under Portfolio on the home page)
	- `responsibilities`, `skills`: optional lists (Key responsibilities, Relevant skills) shown below the facts row on the project page and on the Portfolio cards on the home page
	- Image album: list images in the front matter (e.g. `design_docs:` with `- src:` and `caption:` per image) and put `{% include album.html items=page.design_docs %}` where it should appear in the text
	- Numbered steps with images below each other: list them in the front matter (e.g. `progress:` with `- title:`, `text:` and `images:` per step) and put `{% include steps.html items=page.progress %}` in the text. A step can show a short silent looping clip instead, with `video:` (`src`, `poster`, `caption`)
	- `image`: optional cover/thumbnail path, e.g. `/assets/images/my-game/cover.jpg`
	- `thumbnail`: optional image for the project cards on the home and projects pages; falls back to `image` when left out
	- `video`: optional YouTube video ID (the part after `youtu.be/`), shown instead of the cover image on the project page; `image` is still used for cards
	- `play_url`: optional link to a playable build (e.g. itch.io); shows a Play button next to the title
3. Write the project text below the front matter in Markdown.

The Projects page lists projects newest year first, then by `order`.

## Preview locally (optional)

Pushing to GitHub is enough; the live site updates about a minute later. To preview on your own computer first, install Ruby, then:

```
bundle install
bundle exec jekyll serve
```

and open http://localhost:4000/portfolio/.
