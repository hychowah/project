/* Progressive media, project navigation and the light/dark switch. */
(() => {
  "use strict";
  const box = document.querySelector("[data-lightbox-root]");
  const image = box?.querySelector("img");
  const caption = box?.querySelector("[data-lightbox-caption]");
  let items = [];
  let index = 0;
  let opener = null;

  // Keep the still image beneath the video until the first frame is playing.
  // Move the same player into the lightbox so opening it doesn't restart a download.
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const players = new Map();
  let loaded = document.readyState === "complete";

  function setupClip(trigger) {
    const preview = trigger.querySelector("img");
    const still = preview.src;
    const video = document.createElement("video");
    video.defaultMuted = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "none";
    video.setAttribute("aria-label", preview.alt);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "clip-toggle";
    toggle.hidden = true;
    // A card is one big link. Keep its control outside the link.
    (trigger.closest("[data-project-link]") || trigger).after(toggle);
    let visible = false;
    let manual = null;
    let enlarged = false;
    let fallback = !video.canPlayType("video/mp4");
    let playing = false;

    function control(label) {
      toggle.hidden = !label;
      toggle.textContent = label;
    }

    function sync() {
      const active = enlarged || ((loaded || manual) && visible && box.hidden);
      const auto = !motionQuery.matches && !navigator.connection?.saveData;
      const enabled = manual ?? auto;
      playing = !document.hidden && active && enabled;
      if (fallback) {
        const target = enlarged ? image : preview;
        const src = playing ? trigger.dataset.src : still;
        if (target.getAttribute("src") !== src) target.src = src;
        control(playing ? "Pause" : enabled ? "" : "Play");
        return;
      }

      video.autoplay = playing;
      if (!playing) {
        video.pause();
        control(enabled ? "" : "Play");
        return;
      }
      if (!video.isConnected) trigger.append(video);
      if (!video.src) video.src = trigger.dataset.video;
      if (video.paused) {
        control("");
        video.play().catch(error => {
          // Scrolling away or moving the player into the lightbox can interrupt play().
          if (playing && error.name !== "AbortError") useAnimation();
        });
      }
    }

    function useAnimation() {
      if (fallback) return;
      fallback = true;
      video.pause();
      video.remove();
      if (enlarged) image.hidden = false;
      sync();
    }

    video.addEventListener("playing", () => {
      video.classList.add("is-playing");
      control("Pause");
    });
    video.addEventListener("error", useAnimation);
    toggle.addEventListener("click", () => {
      manual = !playing;
      sync();
    });
    players.set(trigger, {
      sync,
      enlarge(open) {
        enlarged = open;
        if (fallback) {
          preview.src = still;
          return;
        }
        video.controls = open;
        if (open) {
          video.poster = still;
          box.querySelector(".lightbox__stage").append(video);
          if (!video.src) video.src = trigger.dataset.video;
        } else {
          video.pause();
          trigger.append(video);
        }
      },
      get fallback() { return fallback; }
    });
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(trigger);
    motionQuery.addEventListener?.("change", () => { manual = null; sync(); });
  }

  function syncClips() {
    players.forEach(player => player.sync());
  }

  if ("IntersectionObserver" in window) {
    document.querySelectorAll("[data-video]").forEach(setupClip);
    window.addEventListener("load", () => {
      loaded = true;
      syncClips();
    });
    document.addEventListener("visibilitychange", syncClips);
  }

  // Warm only the linked HTML after a deliberate hover or keyboard focus.
  const prefetched = new Set();
  document.querySelectorAll("[data-project-link]").forEach(link => {
    let timer;
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!loaded || document.hidden || navigator.connection?.saveData ||
            prefetched.has(link.href) || link.origin !== location.origin) return;
        const hint = document.createElement("link");
        hint.rel = "prefetch";
        hint.href = link.href;
        hint.as = "document";
        document.head.append(hint);
        prefetched.add(link.href);
      }, 200);
    }
    link.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") schedule(); });
    link.addEventListener("focus", schedule);
    link.addEventListener("pointerleave", () => clearTimeout(timer));
    link.addEventListener("blur", () => clearTimeout(timer));
  });

  function show(next) {
    if (!box.hidden) players.get(items[index])?.enlarge(false);
    box.hidden = false;
    index = (next + items.length) % items.length;
    const item = items[index];
    const player = players.get(item);
    if (player) {
      image.removeAttribute("src");
      player.enlarge(true);
    } else {
      image.src = item.dataset.src;
    }
    image.hidden = Boolean(player && !player.fallback);
    syncClips();
    image.alt = item.dataset.alt || "";
    caption.textContent = item.dataset.title || item.dataset.alt || "";
    box.querySelector("[data-lightbox-nav]").hidden = items.length < 2;
  }

  function open(trigger) {
    const group = trigger.closest("[data-gallery]");
    items = group ? [...group.querySelectorAll("[data-lightbox]")] : [trigger];
    opener = trigger;
    show(items.indexOf(trigger));
    document.body.style.overflow = "hidden";
    box.querySelector("[data-lightbox-close]").focus();
  }

  function close() {
    players.get(items[index])?.enlarge(false);
    box.hidden = true;
    syncClips();
    image.removeAttribute("src");
    document.body.style.overflow = "";
    opener?.focus();
  }

  if (box) {
    document.addEventListener("click", event => {
      const trigger = event.target.closest("[data-lightbox]");
      if (trigger) { open(trigger); return; }
      if (box.hidden) return;
      if (event.target.closest("[data-lightbox-close]") || event.target === box || event.target.matches(".lightbox__stage")) close();
      else if (event.target.closest("[data-lightbox-prev]")) show(index - 1);
      else if (event.target.closest("[data-lightbox-next]")) show(index + 1);
    });

    document.addEventListener("keydown", event => {
      if (box.hidden) return;
      if (event.key === "Escape") close();
      else if (event.key === "ArrowLeft" && items.length > 1) show(index - 1);
      else if (event.key === "ArrowRight" && items.length > 1) show(index + 1);
      else if (event.key === "Tab") {
        const focusable = [...box.querySelectorAll("button")].filter(button => !button.closest("[hidden]"));
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
  }

  // Theme: follows the system setting until the visitor picks one with the header button.
  // The pre-paint script in head.html applies a saved choice before the page is drawn.
  const root = document.documentElement;
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const currentTheme = () => root.dataset.theme || (darkQuery.matches ? "dark" : "light");

  function syncToggle() {
    const theme = currentTheme();
    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      button.dataset.mode = theme;
      button.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    });
  }

  function setTheme(theme, origin) {
    const apply = () => {
      root.dataset.theme = theme;
      try { localStorage.setItem("portfolio-theme", theme); } catch { /* storage unavailable */ }
      syncToggle();
    };
    if (motionQuery.matches) { apply(); return; }
    if (document.startViewTransition && origin) {
      // Reveal the new colours in a circle growing from the button.
      const rect = origin.getBoundingClientRect();
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const transition = document.startViewTransition(apply);
      transition.ready.then(() => {
        root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 600, easing: "cubic-bezier(.2, .7, .2, 1)", pseudoElement: "::view-transition-new(root)" });
      }).catch(() => {});
      return;
    }
    root.classList.add("theme-fade");
    apply();
    setTimeout(() => root.classList.remove("theme-fade"), 400);
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-theme-toggle]");
    if (button) setTheme(currentTheme() === "dark" ? "light" : "dark", button);
  });
  darkQuery.addEventListener?.("change", syncToggle);
  syncToggle();
})();
