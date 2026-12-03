// Doodling: hold the right mouse button and drag anywhere on the page to draw.
// Drawings stay (and scroll with the page) until it is reloaded or left,
// or until the eraser button in the bottom left corner clears them.
// The parts of a line drawn on a home page project image stick to that image:
// they are drawn on a small canvas inside the image, so the browser tilts and
// grows them with it on hover (like ink on paper) with no delay, and they stop
// at its edges. The images sit above the page drawings, so the parts drawn
// beside an image pass under it.
// The browser's right-click menu: a right-click without dragging still opens
// it where the browser allows (Windows); Shift + right-click always does.
// On the home page a few blue scribbles are drawn in when the page loads
// (see SCRIBBLES below); they sit on the page like any other drawing, and
// the eraser clears them too. They come back when the page is reloaded.
// To remove the feature: delete this file, its script tag in
// _layouts/default.html and the "Doodling" block in css/style.css.
(function () {
	// Drawing needs a mouse (touch screens have no right button);
	// the scribbles and the eraser are there on every device
	const canDraw = window.matchMedia("(pointer: fine)").matches;

	const WIDTH = 4;
	const MOVE_THRESHOLD = 4; // px before a right-press counts as drawing
	const MENU_GRACE = 700; // ms after a line during which the menu stays blocked
	const SURFACES = ".showcase__media"; // elements a line sticks to when started on them

	const root = document.documentElement;
	const canvas = document.createElement("canvas");
	canvas.className = "doodle";
	canvas.setAttribute("aria-hidden", "true");
	document.body.appendChild(canvas);
	const ctx = canvas.getContext("2d");

	// Eraser button in the bottom left corner; shows up once something is drawn
	const eraser = document.createElement("button");
	eraser.type = "button";
	eraser.className = "doodle-eraser";
	eraser.title = "Erase drawings";
	eraser.setAttribute("aria-label", "Erase drawings");
	eraser.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 20.5H20M3.8 14.6l9.8-9.8a2 2 0 0 1 2.8 0l3.3 3.3a2 2 0 0 1 0 2.8l-7.6 7.6a3 3 0 0 1-2.1.9H8.4a3 3 0 0 1-2.1-.9l-2.5-2.5a1 1 0 0 1 0-1.4zM9 9.4l5.6 5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
	document.body.appendChild(eraser);

	// Strokes are kept in page coordinates, so they scroll with the content;
	// strokes on a surface are kept in that surface's untransformed coordinates
	// and drawn on the surface's own canvas
	const strokes = [];
	const surfaceCanvases = new Map(); // surface element -> its canvas
	let stroke = null; // the stroke being drawn
	let start = null; // where the right button went down
	let moved = false; // whether the current right-press has drawn anything
	let lastLineEnd = -Infinity; // when the last line was finished
	let colorIndex = 0;
	let frame = 0;

	// Page position of an element's untransformed box (offsets ignore transforms)
	function boxPosition(el) {
		let x = 0;
		let y = 0;
		for (let n = el; n; n = n.offsetParent) {
			x += n.offsetLeft;
			y += n.offsetTop;
		}
		return { x, y };
	}

	// Maps a surface's own coordinates to page coordinates, using its transform right now
	// (mid-transition values included)
	function surfaceMatrix(el) {
		const style = getComputedStyle(el);
		const [ox, oy] = style.transformOrigin.split(" ").map(parseFloat);
		const box = boxPosition(el);
		const t = style.transform === "none" ? new DOMMatrix() : new DOMMatrix(style.transform);
		return new DOMMatrix().translate(box.x + ox, box.y + oy).multiply(t).translate(-ox, -oy);
	}

	// A pointer position (client coordinates) in a stroke's own coordinates
	function toStroke(s, clientX, clientY) {
		const page = new DOMPoint(clientX + scrollX, clientY + scrollY);
		if (!s.surface) return { x: page.x, y: page.y };
		const local = page.matrixTransform(surfaceMatrix(s.surface).inverse());
		return { x: local.x, y: local.y };
	}

	// The surface under a pointer position, going by where it is drawn right now
	function surfaceAt(clientX, clientY) {
		const page = new DOMPoint(clientX + scrollX, clientY + scrollY);
		for (const el of document.querySelectorAll(SURFACES)) {
			const p = page.matrixTransform(surfaceMatrix(el).inverse());
			if (p.x >= 0 && p.y >= 0 && p.x <= el.offsetWidth && p.y <= el.offsetHeight) return el;
		}
		return null;
	}

	// Starts a piece of the current line on a surface (or on the page when null)
	function startPiece(surface, color, from, to) {
		stroke = { color, surface, points: [] };
		// On a surface, keep the line as wide on screen as on the page right now
		if (surface) {
			const m = surfaceMatrix(surface);
			stroke.scale = Math.hypot(m.a, m.b);
		}
		// Both ends of the crossing segment, so the pieces meet exactly at the edge
		stroke.points.push(toStroke(stroke, from.x, from.y), toStroke(stroke, to.x, to.y));
		strokes.push(stroke);
	}

	// Each stroke takes the next colour from the palette
	function nextColor() {
		const names = ["--red", "--blue", "--yellow"];
		const value = getComputedStyle(root).getPropertyValue(names[colorIndex % names.length]).trim();
		colorIndex++;
		return value || "#a00d39";
	}

	// Traces a stroke as a smooth line through the midpoints between samples
	function trace(c, pts) {
		c.beginPath();
		c.moveTo(pts[0].x, pts[0].y);
		for (let i = 1; i < pts.length - 1; i++) {
			const mx = (pts[i].x + pts[i + 1].x) / 2;
			const my = (pts[i].y + pts[i + 1].y) / 2;
			c.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
		}
		const end = pts[pts.length - 1];
		c.lineTo(end.x, end.y);
	}

	// A surface's canvas, made on first use. It covers the surface's box and is drawn
	// at twice the screen resolution so the ink stays sharp when the image grows.
	function surfaceCanvas(el) {
		let c = surfaceCanvases.get(el);
		if (!c) {
			c = document.createElement("canvas");
			c.className = "doodle-surface";
			c.setAttribute("aria-hidden", "true");
			el.appendChild(c);
			surfaceCanvases.set(el, c);
		}
		const ratio = (window.devicePixelRatio || 1) * 2;
		const w = Math.round(el.offsetWidth * ratio);
		const h = Math.round(el.offsetHeight * ratio);
		if (c.width !== w || c.height !== h) {
			c.width = w;
			c.height = h;
		}
		return { c, ratio };
	}

	// ---------------------------------------------------------------------
	// Scribbles: blue marks drawn around the home page text when it loads.
	// Each one is worked out from where its text is right now, so they move
	// with the layout when the window is resized. They are kept in page
	// coordinates like the page drawings, and drawn in one after another.

	const SCRIBBLE_WIDTH = 3;
	const SCRIBBLE_SPEED = 0.9; // px of line per ms while drawing in
	const SCRIBBLE_PAUSE = 120; // ms between scribbles
	let scribbles = [];
	let scribblesOn = true; // false once erased
	let scribblesStart = Infinity; // when drawing in started (Infinity: not yet)

	// The same small wobble every time the page loads
	function wobble(seed) {
		let t = seed;
		return () => {
			t = (t + 0x6d2b79f5) | 0;
			let x = Math.imul(t ^ (t >>> 15), 1 | t);
			x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
			return ((x ^ (x >>> 14)) >>> 0) / 4294967296 - 0.5;
		};
	}

	// An element's box in page coordinates (null when it is not shown)
	function pageBox(el) {
		if (!el) return null;
		const r = el.getBoundingClientRect();
		if (!r.width && !r.height) return null;
		return { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY, width: r.width, height: r.height };
	}

	// The box of just the text in an element (a block heading is wider than its words)
	function textBox(el) {
		if (!el) return null;
		const range = document.createRange();
		range.selectNodeContents(el);
		const r = range.getBoundingClientRect();
		if (!r.width) return null;
		return { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY, width: r.width, height: r.height };
	}

	// A line through points made by f(t) for t from 0 to 1, with a little hand wobble
	function path(f, steps, seed, shake) {
		const rnd = wobble(seed);
		const pts = [];
		for (let i = 0; i <= steps; i++) {
			const p = f(i / steps);
			pts.push({ x: p.x + rnd() * shake, y: p.y + rnd() * shake });
		}
		return pts;
	}

	function lineLength(pts) {
		let len = 0;
		for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
		return len;
	}

	// The scribbles, in the order they are drawn in. Each returns its lines
	// (and text) for the current layout, or nothing when its text is not on the page.
	const SCRIBBLES = [
		// A curvy underline under "Vilmos" in the greeting, with a flick at the end
		() => {
			const b = pageBox(document.querySelector(".hero__hello .tip"));
			if (!b) return [];
			return [path((t) => ({
				x: b.left - 2 + t * (b.width + 8),
				y: b.bottom + 5 + Math.sin(Math.PI * t) * 3 - Math.max(0, t - 0.88) * 60
			}), 24, 11, 0.8)];
		},
		// Three little marks beside the headline, like it is shouting
		() => {
			const first = pageBox(document.querySelector(".hero h1 .hero__letter"));
			if (!first) return [];
			const ax = first.left - 4;
			const ay = first.top + first.height * 0.3;
			// Shorter marks where the margin is narrow, so they stay on the page
			const room = Math.min(1, (ax - 6) / 34);
			if (room < 0.35) return [];
			const marks = [[-0.55, -0.83, 22], [-0.9, -0.42, 24], [-1, 0.18, 18]];
			return marks.map(([dx, dy, len], i) => path((t) => ({
				x: ax + dx * room * (8 + t * len),
				y: ay + dy * room * (8 + t * len)
			}), 6, 20 + i, 0.6));
		},
		// Two wavy lines under "VIDEO GAMES!" (one pair per line of text, if it wraps)
		() => {
			const words = Array.from(document.querySelectorAll(".hero h1 .hero__word"))
				.filter((w) => /^(video|games!?)$/i.test(w.textContent.trim()))
				.map(pageBox)
				.filter(Boolean);
			if (!words.length) return [];
			const rows = [];
			words.forEach((w) => {
				const row = rows.find((r) => Math.abs(r.top - w.top) < w.height / 2);
				if (row) {
					row.left = Math.min(row.left, w.left);
					row.right = Math.max(row.right, w.right);
					row.bottom = Math.max(row.bottom, w.bottom);
				} else {
					rows.push(Object.assign({}, w));
				}
			});
			const lines = [];
			rows.forEach((r, i) => {
				const w = r.right - r.left;
				lines.push(path((t) => ({
					x: r.left + 4 + t * (w + 2),
					y: r.bottom + 2 + Math.sin(t * Math.PI * 2.5) * 1.6 - t * 3
				}), 40, 30 + i, 0.7));
				lines.push(path((t) => ({
					x: r.left + 24 + t * (w * 0.68),
					y: r.bottom + 14 + Math.sin(t * Math.PI * 2 + 1) * 1.4 + t * 2
				}), 30, 40 + i, 0.7));
			});
			return lines;
		},
		// A loop around "Portfolio" that overshoots where it started
		() => {
			const b = textBox(document.querySelector(".work__head h2"));
			if (!b) return [];
			// Reaches past the word on both sides, but no further left than the page margin
			const cx = (b.left + b.right) / 2 + 10;
			const cy = (b.top + b.bottom) / 2 + 2;
			const rx = b.width / 2 + Math.max(14, Math.min(40, b.left - 2));
			const ry = b.height / 2 + 14;
			const start = -Math.PI * 0.62; // top, a little left of the middle
			return [path((t) => {
				const turn = t * 1.12;
				const a = start - turn * Math.PI * 2;
				return {
					x: cx + Math.cos(a) * rx * (1 + 0.04 * turn),
					y: cy + Math.sin(a) * ry * (1 + 0.1 * turn) - turn * 5
				};
			}, 70, 50, 1)];
		},
		// "That's me" with an arrow to the buddy (only where the buddy is shown)
		() => {
			const b = pageBox(document.querySelector(".buddy"));
			if (!b) return [];
			const end = { x: b.left - 4, y: b.top + 26 };
			const from = { x: end.x - 62, y: end.y + 8 };
			const ctrl = { x: end.x - 26, y: end.y - 14 };
			const arrow = path((t) => ({
				x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * ctrl.x + t * t * end.x,
				y: (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * ctrl.y + t * t * end.y
			}), 20, 60, 0.5);
			const head = [
				{ x: end.x - 9, y: end.y - 8 },
				{ x: end.x, y: end.y },
				{ x: end.x - 10, y: end.y + 6 }
			];
			const text = { text: "THAT'S ME", right: from.x - 10, y: from.y + 10, size: 20, tilt: -0.1, spacing: 5, seed: 70 };
			return [text, arrow, head];
		}
	];

	// Works out every scribble for the current layout, with when each is drawn in
	function layoutScribbles() {
		if (!scribblesOn) return;
		const color = getComputedStyle(root).getPropertyValue("--blue").trim() || "#33a7c1";
		let at = 0;
		scribbles = [];
		SCRIBBLES.forEach((make) => {
			make().forEach((item) => {
				const length = item.text ? item.text.length * 14 : lineLength(item);
				scribbles.push({ item, color, at, length });
				at += length / SCRIBBLE_SPEED;
			});
			at += SCRIBBLE_PAUSE;
		});
		if (scribbles.length) eraser.classList.add("is-visible");
		redraw();
	}

	// Keeps redrawing while the scribbles are being drawn in
	function animateScribbles() {
		redraw();
		const last = scribbles[scribbles.length - 1];
		if (last && performance.now() - scribblesStart < last.at + last.length / SCRIBBLE_SPEED) {
			requestAnimationFrame(animateScribbles);
		}
	}

	// Hand-lettered text: letter by letter, spaced out, each a little off the line
	function drawLetters(item, color, shown) {
		const rnd = wobble(item.seed);
		ctx.save();
		ctx.fillStyle = color;
		ctx.font = "500 " + item.size + "px Caveat, cursive";
		ctx.textBaseline = "alphabetic";
		const widths = Array.from(item.text).map((ch) => ctx.measureText(ch).width + item.spacing);
		const total = widths.reduce((a, w) => a + w, 0) - item.spacing;
		ctx.translate(item.right - total, item.y);
		ctx.rotate(item.tilt);
		let x = 0;
		Array.from(item.text).forEach((ch, i) => {
			const dy = rnd() * 4;
			const da = rnd() * 0.25;
			if (i < shown) {
				ctx.save();
				ctx.translate(x, dy);
				ctx.rotate(da);
				ctx.fillText(ch, 0, 0);
				ctx.restore();
			}
			x += widths[i];
		});
		ctx.restore();
	}

	// Draws the scribbles on the page canvas (the context is in page coordinates)
	function drawScribbles() {
		const elapsed = performance.now() - scribblesStart;
		ctx.lineWidth = SCRIBBLE_WIDTH;
		for (const s of scribbles) {
			const done = Math.min(1, (elapsed - s.at) * SCRIBBLE_SPEED / s.length);
			if (done <= 0) continue;
			if (s.item.text) {
				drawLetters(s.item, s.color, Math.ceil(done * s.item.text.length));
				continue;
			}
			const pts = s.item.slice(0, Math.max(2, Math.ceil(done * s.item.length)));
			ctx.strokeStyle = s.color;
			trace(ctx, pts);
			ctx.stroke();
		}
		ctx.lineWidth = WIDTH;
	}

	// ---------------------------------------------------------------------

	function draw() {
		frame = 0;
		const dpr = window.devicePixelRatio || 1;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, innerWidth, innerHeight);
		ctx.lineCap = "round";
		ctx.lineJoin = "round";
		ctx.lineWidth = WIDTH;
		ctx.translate(-scrollX, -scrollY);
		drawScribbles();
		// Page strokes on the page canvas
		for (const s of strokes) {
			if (s.surface) continue;
			ctx.strokeStyle = s.color;
			trace(ctx, s.points);
			ctx.stroke();
		}
		// Surface strokes on each surface's canvas, in the surface's own coordinates
		const surfaces = new Set(surfaceCanvases.keys());
		for (const s of strokes) if (s.surface) surfaces.add(s.surface);
		for (const el of surfaces) {
			const { c, ratio } = surfaceCanvas(el);
			const sc = c.getContext("2d");
			sc.setTransform(1, 0, 0, 1, 0, 0);
			sc.clearRect(0, 0, c.width, c.height);
			sc.setTransform(ratio, 0, 0, ratio, 0, 0);
			sc.lineCap = "round";
			sc.lineJoin = "round";
			for (const s of strokes) {
				if (s.surface !== el) continue;
				// As wide on screen as a page line was when it was drawn
				sc.lineWidth = WIDTH / (s.scale || 1);
				sc.strokeStyle = s.color;
				trace(sc, s.points);
				sc.stroke();
			}
		}
	}

	function redraw() {
		if (!frame) frame = requestAnimationFrame(draw);
	}

	function resize() {
		const dpr = window.devicePixelRatio || 1;
		canvas.width = Math.round(innerWidth * dpr);
		canvas.height = Math.round(innerHeight * dpr);
		redraw();
	}

	if (canDraw) {
		document.addEventListener("pointerdown", (e) => {
			if (e.pointerType !== "mouse") return;
			if (e.button !== 2 || e.shiftKey) {
				moved = false;
				return;
			}
			e.preventDefault();
			// Keep receiving the release even if it happens outside the window
			try {
				root.setPointerCapture(e.pointerId);
			} catch (err) {
				// Not supported: the release is still caught inside the window
			}
			start = { x: e.clientX, y: e.clientY };
			moved = false;
			stroke = null;
		});

		let last = null; // previous pointer position of the line being drawn
		document.addEventListener("pointermove", (e) => {
			if (!start || !(e.buttons & 2)) return;
			const here = { x: e.clientX, y: e.clientY };
			const surface = surfaceAt(here.x, here.y);
			if (!stroke) {
				if (Math.hypot(here.x - start.x, here.y - start.y) < MOVE_THRESHOLD) return;
				moved = true;
				startPiece(surfaceAt(start.x, start.y), nextColor(), start, here);
				root.classList.add("is-doodling");
				eraser.classList.add("is-visible");
			} else if (surface !== stroke.surface) {
				// Crossed an image's edge: finish this piece and go on in a new one, same colour
				stroke.points.push(toStroke(stroke, here.x, here.y));
				startPiece(surface, stroke.color, last, here);
			} else {
				stroke.points.push(toStroke(stroke, here.x, here.y));
			}
			last = here;
			redraw();
		});

		function stop() {
			if (stroke) lastLineEnd = performance.now();
			start = null;
			stroke = null;
			root.classList.remove("is-doodling");
		}
		document.addEventListener("pointerup", stop);
		document.addEventListener("pointercancel", stop);
		window.addEventListener("blur", stop);

		// Keep the menu out of the way while drawing. On Windows it opens when the
		// button is released, so a click without dragging still gets it; elsewhere
		// it opens on press, so it is held back unless Shift is down. Shortly after
		// a line it is always held back, since some mice send an extra click
		// (a "bounce") as the button is let go.
		document.addEventListener("contextmenu", (e) => {
			if (e.shiftKey) return;
			if (start || moved || performance.now() - lastLineEnd < MENU_GRACE) e.preventDefault();
		});
	}

	eraser.addEventListener("click", () => {
		strokes.length = 0;
		scribbles = [];
		scribblesOn = false;
		eraser.classList.remove("is-visible");
		redraw();
	});

	window.addEventListener("scroll", redraw, { passive: true });
	window.addEventListener("resize", () => {
		layoutScribbles();
		resize();
	});
	resize();
	// Fonts change where the text sits, so the scribbles wait for them
	(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
		layoutScribbles();
		scribblesStart = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? -Infinity : performance.now();
		animateScribbles();
	});
})();
