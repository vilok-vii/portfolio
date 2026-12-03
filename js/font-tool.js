// Font tool: a design aid for trying out fonts and sizes live, for every kind
// of heading and text on the site.
// Hidden from visitors. Turn it on by opening any page with ?fonts at the end
// of the address (e.g. /portfolio/?fonts); it then stays on in this browser
// until "Turn off" in the panel (or ?fonts=off).
// Choices are kept in this browser while browsing between pages; "Copy" puts
// them on the clipboard as CSS rules to paste into css/style.css (or send them
// to whoever edits the site).
// Any Google Font can be typed in by name; it is loaded when picked.
// To remove the tool: delete this file, its script tag in
// _layouts/default.html and the "Font tool" block in css/style.css.
(function () {
	const ON_KEY = "fontTool";
	const STYLES_KEY = "fontToolStyles";

	const store = {
		get(key) {
			try {
				return localStorage.getItem(key);
			} catch (e) {
				return null;
			}
		},
		set(key, value) {
			try {
				if (value === null) localStorage.removeItem(key);
				else localStorage.setItem(key, value);
			} catch (e) {
				// Storage blocked: the tool still works on this page
			}
		}
	};

	// ?fonts turns the tool on, ?fonts=off turns it off
	const param = new URLSearchParams(location.search).get("fonts");
	if (param !== null) store.set(ON_KEY, param === "off" ? null : "on");
	if (param === "off" || (param === null && store.get(ON_KEY) !== "on")) return;

	// Every kind of text on the site, with the elements it covers
	const ROLES = [
		{ id: "name", label: "Name in the header", sel: ".brand__name" },
		{ id: "tagline", label: "Tagline in the header", sel: ".brand__tagline" },
		{ id: "nav", label: "Navigation", sel: ".site-nav a" },
		{ id: "hello", label: "Greeting (Hello! I'm Vilmos)", sel: ".hero__hello" },
		{ id: "headline", label: "Home page headline", sel: ".hero h1" },
		{ id: "lead", label: "Intro line under the headline", sel: ".hero__lead" },
		{ id: "section", label: "Section title (Portfolio)", sel: ".work__head h2" },
		{ id: "page", label: "Page titles (About, Projects, project names)", sel: ".page__head h1, .about__body > h1, .welcome h1" },
		{ id: "project", label: "Project titles (cards)", sel: ".showcase__body h3, .card__title" },
		{ id: "subhead", label: "Sub-headings on project pages", sel: ".project-body h2, .steps__item h3" },
		{ id: "skillgroup", label: "Skill group names (About)", sel: ".skills h3" },
		{ id: "label", label: "Small labels (categories, Skills, Contact)", sel: ".label, .project-meta dt" },
		{ id: "body", label: "Body text", sel: "body" },
		{ id: "paper", label: "Text on the paper", sel: ".paper" },
		{ id: "list", label: "Bullet lists", sel: ".showcase__focus li, .project-focus li" },
		{ id: "tags", label: "Tags", sel: ".tags li" },
		{ id: "button", label: "Buttons", sel: ".btn" },
		{ id: "back", label: "Back and next links", sel: ".back, .pager a" },
		{ id: "caption", label: "Captions", sel: ".video-figure figcaption, .icon-set figcaption, .album__item figcaption, .lightbox__caption" },
		{ id: "tooltip", label: "Tooltips and speech bubble", sel: ".tip__box, .buddy__bubble" },
		{ id: "footer", label: "Footer", sel: ".site-footer" }
	];

	// Suggestions in the font field. The site's own fonts come first; any other
	// Google Font name can be typed in too.
	const SITE_FONTS = ["Short Stack", "Rubik Mono One", "Cabin Sketch", "Caveat", "Special Elite"];
	const MORE_FONTS = ["Palette Mosaic", "Permanent Marker", "Patrick Hand", "Gochi Hand", "Kalam", "Amatic SC", "Bangers", "Luckiest Guy", "Fredoka", "Baloo 2", "Rubik", "Inter", "Space Mono", "Courier Prime"];

	let saved = {};
	try {
		saved = JSON.parse(store.get(STYLES_KEY) || "{}") || {};
	} catch (e) {
		saved = {};
	}

	// Loads a Google Font once; calls back with false if Google Fonts does not have it
	const loaded = new Map(SITE_FONTS.map((f) => [f, Promise.resolve(true)]));
	function loadFont(name) {
		if (!loaded.has(name)) {
			const family = encodeURIComponent(name).replace(/%20/g, "+");
			const tryLink = (query) => new Promise((resolve) => {
				const link = document.createElement("link");
				link.rel = "stylesheet";
				link.href = "https://fonts.googleapis.com/css2?family=" + query + "&display=swap";
				link.onload = () => resolve(true);
				link.onerror = () => {
					link.remove();
					resolve(false);
				};
				document.head.appendChild(link);
			});
			// Regular and bold where the font has both, otherwise whatever it has
			loaded.set(name, tryLink(family + ":wght@400;700").then((ok) => ok || tryLink(family)));
		}
		return loaded.get(name);
	}

	// The chosen styles go in one style element, ahead of the site's own rules
	const styleEl = document.createElement("style");
	styleEl.id = "font-tool-styles";
	document.head.appendChild(styleEl);

	function rulesFor(forCopy) {
		return ROLES.filter((r) => saved[r.id]).map((r) => {
			const s = saved[r.id];
			const lines = [];
			if (s.family) lines.push('font-family: "' + s.family + '", sans-serif');
			if (s.size) lines.push("font-size: " + s.size + "px");
			if (s.bold !== undefined) lines.push("font-weight: " + (s.bold ? 700 : 400));
			if (s.caps !== undefined) lines.push("text-transform: " + (s.caps ? "uppercase" : "none"));
			if (!lines.length) return "";
			// On the page the choices must win over the site's rules; the copied CSS is plain
			const imp = forCopy ? "" : " !important";
			return r.sel + " {\n" + lines.map((l) => "\t" + l + imp + ";").join("\n") + "\n}";
		}).filter(Boolean).join("\n\n");
	}

	function apply() {
		ROLES.forEach((r) => {
			const s = saved[r.id];
			if (s && !Object.keys(s).length) delete saved[r.id];
			else if (s && s.family) loadFont(s.family);
		});
		styleEl.textContent = rulesFor(false);
		store.set(STYLES_KEY, Object.keys(saved).length ? JSON.stringify(saved) : null);
	}
	apply();

	// Panel
	const wrap = document.createElement("div");
	wrap.className = "font-tool";
	wrap.innerHTML =
		'<button type="button" class="font-tool__toggle" aria-expanded="false" aria-controls="font-tool-panel" title="Fonts" aria-label="Fonts">' +
		'<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19 9 4h1.5l6 15M5.2 13.5h9.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.5 19v-6.5M15 12.5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
		"</button>" +
		'<div class="font-tool__panel" id="font-tool-panel" role="dialog" aria-label="Fonts" hidden>' +
		'<p class="font-tool__title">Fonts and sizes</p>' +
		'<p class="font-tool__note">Pick a font from the list or type the name of any Google Font. Sizes are in pixels. Point at a row to outline that text on the page; greyed rows are not on this page.</p>' +
		'<datalist id="font-tool-fonts">' + SITE_FONTS.concat(MORE_FONTS).map((f) => '<option value="' + f + '"></option>').join("") + "</datalist>" +
		'<div class="font-tool__rows"></div>' +
		'<div class="font-tool__actions">' +
		'<button type="button" data-action="copy">Copy</button>' +
		'<button type="button" data-action="reset">Reset</button>' +
		'<button type="button" data-action="off">Turn off</button>' +
		"</div>" +
		"</div>";
	document.body.appendChild(wrap);

	const toggle = wrap.querySelector(".font-tool__toggle");
	const panel = wrap.querySelector(".font-tool__panel");
	const rowsEl = wrap.querySelector(".font-tool__rows");

	function firstFamily(value) {
		return value.split(",")[0].trim().replace(/^["']|["']$/g, "");
	}

	const rows = ROLES.map((r) => {
		const row = document.createElement("div");
		row.className = "font-tool__row";
		const id = "font-tool-" + r.id;
		row.innerHTML =
			'<label class="font-tool__label" for="' + id + '">' + r.label + "</label>" +
			'<div class="font-tool__controls">' +
			'<input type="text" id="' + id + '" class="font-tool__family" list="font-tool-fonts" spellcheck="false" autocomplete="off" aria-label="' + r.label + ': font">' +
			'<input type="number" class="font-tool__size" min="6" max="240" step="1" aria-label="' + r.label + ': size in pixels">' +
			'<button type="button" class="font-tool__flag font-tool__flag--bold" aria-pressed="false" title="Bold" aria-label="' + r.label + ': bold">B</button>' +
			'<button type="button" class="font-tool__flag" aria-pressed="false" title="Capitals" aria-label="' + r.label + ': capitals">AA</button>' +
			'<button type="button" class="font-tool__undo" title="Back to the site\'s own style" aria-label="' + r.label + ': back to the site\'s own style">&#8634;</button>' +
			"</div>";
		rowsEl.appendChild(row);
		const family = row.querySelector(".font-tool__family");
		const size = row.querySelector(".font-tool__size");
		const [bold, caps] = row.querySelectorAll(".font-tool__flag");
		const undo = row.querySelector(".font-tool__undo");

		function change(key, value) {
			saved[r.id] = Object.assign({}, saved[r.id], { [key]: value });
			apply();
			refresh();
		}
		family.addEventListener("change", () => {
			const name = family.value.trim();
			if (!name) return;
			family.classList.remove("is-invalid");
			loadFont(name).then((ok) => {
				family.classList.toggle("is-invalid", !ok);
				if (ok) change("family", name);
			});
		});
		size.addEventListener("input", () => {
			const value = Math.round(Number(size.value));
			if (value >= 6 && value <= 240) change("size", value);
		});
		bold.addEventListener("click", () => change("bold", bold.getAttribute("aria-pressed") !== "true"));
		caps.addEventListener("click", () => change("caps", caps.getAttribute("aria-pressed") !== "true"));
		undo.addEventListener("click", () => {
			delete saved[r.id];
			family.classList.remove("is-invalid");
			apply();
			refresh();
		});

		// Outline the text this row covers while pointing at the row
		row.addEventListener("mouseenter", () => {
			document.querySelectorAll(r.sel).forEach((el) => el.classList.add("font-tool-highlight"));
		});
		row.addEventListener("mouseleave", () => {
			document.querySelectorAll(".font-tool-highlight").forEach((el) => el.classList.remove("font-tool-highlight"));
		});
		return { role: r, row, family, size, bold, caps };
	});

	// Shows what each kind of text looks like right now, leaving alone the field being typed in
	function refresh() {
		rows.forEach(({ role, row, family, size, bold, caps }) => {
			const el = document.querySelector(role.sel);
			const s = saved[role.id] || {};
			row.classList.toggle("is-changed", Boolean(saved[role.id]));
			row.classList.toggle("is-absent", !el);
			const cs = el ? getComputedStyle(el) : null;
			if (document.activeElement !== family) family.value = s.family || (cs ? firstFamily(cs.fontFamily) : "");
			if (document.activeElement !== size) size.value = s.size || (cs ? Math.round(parseFloat(cs.fontSize)) : "");
			const isBold = s.bold !== undefined ? s.bold : Boolean(cs && parseInt(cs.fontWeight, 10) >= 600);
			const isCaps = s.caps !== undefined ? s.caps : Boolean(cs && cs.textTransform === "uppercase");
			bold.setAttribute("aria-pressed", String(isBold));
			caps.setAttribute("aria-pressed", String(isCaps));
		});
	}

	function open(show) {
		panel.hidden = !show;
		toggle.setAttribute("aria-expanded", String(show));
		if (show) refresh();
	}
	toggle.addEventListener("click", () => open(panel.hidden));
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && !panel.hidden) {
			open(false);
			toggle.focus();
		}
	});
	// Sizes set with clamp() change with the window width
	window.addEventListener("resize", () => {
		if (!panel.hidden) refresh();
	});

	wrap.querySelector(".font-tool__actions").addEventListener("click", (e) => {
		const button = e.target.closest("button");
		if (!button) return;
		const action = button.dataset.action;
		if (action === "copy") {
			const text = rulesFor(true) || "/* No fonts changed */";
			const done = () => {
				button.textContent = "Copied!";
				setTimeout(() => (button.textContent = "Copy"), 1500);
			};
			if (navigator.clipboard && navigator.clipboard.writeText) {
				navigator.clipboard.writeText(text).then(done, () => window.prompt("Copy these rules:", text));
			} else {
				window.prompt("Copy these rules:", text);
			}
		} else if (action === "reset") {
			saved = {};
			apply();
			refresh();
		} else if (action === "off") {
			saved = {};
			apply();
			store.set(ON_KEY, null);
			styleEl.remove();
			wrap.remove();
		}
	});
})();
