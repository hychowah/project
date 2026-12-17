/* Field selection is carried in the URL; all content remains readable without JS. */
(() => {
  "use strict";
  const labels = {all: "All fields", mechanical: "Mechanical", software: "Software", electronics: "Electronics"};
  const controls = document.querySelector("[data-project-focus]");
  const overview = controls?.dataset.defaultView === "overview";
  const supported = controls ? controls.dataset.supportedFields.split(/\s+/) : Object.keys(labels);
  const cards = [...document.querySelectorAll(".project-card[data-project-fields]")];
  const summaries = [...document.querySelectorAll("[data-focus-summary]")];
  const content = document.querySelector(".project-content");
  const sections = content ? [...content.querySelectorAll("h2[data-project-fields]")] : [];
  const headings = content ? [...content.querySelectorAll("h2")] : [];
  const toc = document.querySelector("[data-project-toc]");
  const sideList = document.querySelector("[data-side-projects]");
  const sideProjects = [...document.querySelectorAll("[data-side-project-fields]")];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let spy = null;

  function updateLinks(field) {
    document.querySelectorAll("[data-project-link], [data-focus-link], .site-header a[href], .site-footer a[href], .portfolio-actions a[href], .portfolio-section-heading a[href], .portfolio-hero__media a[href]").forEach(link => {
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      if (field === "all") url.searchParams.delete("field");
      else url.searchParams.set("field", field);
      link.href = url.pathname + url.search + url.hash;
    });
  }

  // Each field-specific heading names its field, unless the heading already says so.
  sections.forEach(heading => {
    heading.dataset.projectFields.split(/\s+/).forEach(id => {
      if (labels[id] === heading.textContent.trim()) return;
      const tag = document.createElement("span");
      tag.className = "section-tag";
      tag.textContent = labels[id];
      heading.append(tag);
    });
  });

  // "On this page" follows the headings that are showing.
  function buildToc() {
    if (!toc) return;
    if (spy) { spy.disconnect(); spy = null; }
    const shown = headings.filter(heading => !heading.hidden && heading.id);
    const list = toc.querySelector("ul");
    list.replaceChildren(...shown.map(heading => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#" + heading.id;
      link.textContent = heading.firstChild.textContent.trim();
      item.append(link);
      return item;
    }));
    toc.hidden = shown.length < 3;
    const links = [...list.querySelectorAll("a")];
    const mark = id => links.forEach(link => link.setAttribute("aria-current", String(link.hash === "#" + id)));
    if (links[0]) mark(shown[0].id);
    spy = new IntersectionObserver(entries => {
      const hit = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) mark(hit.target.id);
    }, {rootMargin: "-90px 0px -65% 0px"});
    shown.forEach(heading => spy.observe(heading));
  }

  function render(requested) {
    const field = Object.hasOwn(labels, requested) && (requested === "all" || supported.includes(requested)) ? requested : "all";
    let visible = 0;
    cards.forEach(card => {
      card.hidden = field !== "all" && !card.dataset.projectFields.split(/\s+/).includes(field);
      if (!card.hidden) visible += 1;
      // The home grid is below the fold. On the archive prioritize the first matching card.
      const thumbnail = card.querySelector("img");
      if (thumbnail && document.body.classList.contains("portfolio-projects")) {
        thumbnail.fetchPriority = !card.hidden && visible === 1 ? "high" : "auto";
      }
      card.querySelectorAll(".project-card__fields [data-f]").forEach(cell => cell.classList.toggle("is-hit", cell.dataset.f === field));
    });
    // Side projects follow the filter but are not counted as projects.
    sideProjects.forEach(item => { item.hidden = field !== "all" && !item.dataset.sideProjectFields.split(/\s+/).includes(field); });
    if (sideList) sideList.hidden = sideProjects.every(item => item.hidden);
    summaries.forEach(summary => { summary.hidden = summary.dataset.focusSummary !== field; });
    sections.forEach(heading => {
      const hidden = field === "all" ? overview : !heading.dataset.projectFields.split(/\s+/).includes(field);
      heading.hidden = hidden;
      for (let node = heading.nextElementSibling; node && node.tagName !== "H2"; node = node.nextElementSibling) node.hidden = hidden;
    });
    if (controls) {
      controls.hidden = false;
      controls.querySelectorAll("[data-field]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.field === field)));
      const count = controls.querySelector("[data-project-count]");
      if (count) count.textContent = `${visible} project${visible === 1 ? "" : "s"}${field === "all" ? "" : " · " + labels[field]}`;
    }
    updateLinks(field);
    buildToc();
    return field;
  }

  function readURL() {
    const url = new URL(location.href);
    const field = render(url.searchParams.get("field") || "all");
    // Unknown fields and fields unsupported by this project fall back to its default view.
    if (field === "all" && url.searchParams.has("field")) {
      url.searchParams.delete("field");
      history.replaceState(null, "", url);
    }
  }

  if (controls) controls.addEventListener("click", event => {
    const button = event.target.closest("button[data-field]");
    if (!button) return;
    const field = render(button.dataset.field);
    const url = new URL(location.href);
    if (field === "all") url.searchParams.delete("field");
    else url.searchParams.set("field", field);
    if (url.href !== location.href) history.pushState(null, "", url);
  });
  window.addEventListener("popstate", readURL);
  readURL();
})();
