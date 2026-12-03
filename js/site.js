// Scripts used on every page.

// Remember whether projects were opened from the home page or from All projects,
// so the back link on a project page can lead to the same place (see project.js).
(function () {
	const origin = document.querySelector("[data-back-origin]");
	if (!origin) return;
	try {
		sessionStorage.setItem("backOrigin", origin.dataset.backOrigin);
	} catch (e) {
		// Storage blocked: the back link keeps pointing to All projects
	}
})();

// Tooltips (.tip): Escape hides an open one until the pointer or focus leaves it.
// A tooltip opens below its word when the header would cover it above.
document.querySelectorAll(".tip").forEach((tip) => {
	const box = tip.querySelector(".tip__box");
	const header = document.querySelector(".site-header");
	const place = () => {
		if (!box) return;
		const limit = header ? header.getBoundingClientRect().bottom : 0;
		const above = tip.getBoundingClientRect().top - box.offsetHeight - 12;
		tip.classList.toggle("tip--below", above < limit + 8);
	};
	const show = () => tip.classList.remove("tip--dismissed");
	tip.addEventListener("mouseenter", place);
	tip.addEventListener("focus", place);
	tip.addEventListener("mouseleave", show);
	tip.addEventListener("blur", show);
});
document.addEventListener("keydown", (e) => {
	if (e.key !== "Escape") return;
	document.querySelectorAll(".tip:hover, .tip:focus").forEach((tip) => tip.classList.add("tip--dismissed"));
});

// Home page headline: wrap each letter in a span so it can grow and tilt on hover.
// Every hover picks a new random tilt, to the left or to the right.
(function () {
	const title = document.querySelector(".hero h1");
	if (!title) return;
	// Screen readers read the headline as one piece of text, not letter by letter
	title.setAttribute("aria-label", title.textContent.trim());
	const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
	const texts = [];
	while (walker.nextNode()) texts.push(walker.currentNode);
	texts.forEach((node) => {
		const frag = document.createDocumentFragment();
		node.textContent.split(/(\s+)/).forEach((part) => {
			if (!part) return;
			if (/^\s+$/.test(part)) {
				frag.appendChild(document.createTextNode(part));
				return;
			}
			const word = document.createElement("span");
			word.className = "hero__word";
			word.setAttribute("aria-hidden", "true");
			for (const ch of part) {
				const letter = document.createElement("span");
				letter.className = "hero__letter";
				letter.textContent = ch;
				word.appendChild(letter);
			}
			frag.appendChild(word);
		});
		node.replaceWith(frag);
	});
	title.addEventListener("mouseover", (e) => {
		const letter = e.target.closest(".hero__letter");
		if (!letter || letter.contains(e.relatedTarget)) return;
		const angle = 5 + Math.random() * 9;
		letter.style.setProperty("--tilt", (Math.random() < 0.5 ? -angle : angle).toFixed(1) + "deg");
	});
})();

// Dark mode toggle. Light is the default; the choice is remembered.
// (A small script in the page head applies a saved choice before the page draws.)
(function () {
	const root = document.documentElement;
	document.querySelectorAll(".theme-toggle").forEach((button) => {
		button.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
		button.addEventListener("click", () => {
			const dark = root.dataset.theme !== "dark";
			if (dark) {
				root.dataset.theme = "dark";
			} else {
				delete root.dataset.theme;
			}
			button.setAttribute("aria-pressed", String(dark));
			try {
				localStorage.setItem("theme", dark ? "dark" : "light");
			} catch (e) {
				// Storage blocked: the toggle still works for this page
			}
		});
	});
})();

// Menu panel on narrow screens
(function () {
	const toggle = document.querySelector(".menu-toggle");
	const menu = document.getElementById("site-menu");
	const close = document.querySelector(".menu-close");
	const backdrop = document.querySelector(".menu-backdrop");
	if (!toggle || !menu) return;

	const narrow = window.matchMedia("(max-width: 720px)");

	function open() {
		menu.classList.add("is-open");
		toggle.setAttribute("aria-expanded", "true");
		backdrop.hidden = false;
		document.body.style.overflow = "hidden";
		close.focus();
	}

	function shut(returnFocus) {
		if (!menu.classList.contains("is-open")) return;
		menu.classList.remove("is-open");
		toggle.setAttribute("aria-expanded", "false");
		backdrop.hidden = true;
		document.body.style.overflow = "";
		if (returnFocus) toggle.focus();
	}

	toggle.addEventListener("click", open);
	close.addEventListener("click", () => shut(true));
	backdrop.addEventListener("click", () => shut(true));
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") shut(true);
	});
	// Widening the window past the breakpoint closes the panel
	narrow.addEventListener("change", (e) => {
		if (!e.matches) shut(false);
	});
})();
