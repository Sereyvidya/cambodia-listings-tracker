/* Shared helpers for the list and map pages (published site + local dashboard). */
(function () {
  const LT = (window.LT = {});

  LT.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  };
  const esc = LT.esc;

  LT.isLand = l => !l.property_type || l.property_type === "land";

  // Pin category, same priority as the original map:
  // date unknown > not land > real link > approximate.
  LT.pinCat = function (l) {
    if (l.date_unknown) return "unknown";
    if (!LT.isLand(l)) return "other";
    return l.pin_tier === "real_link" ? "exact" : "approx";
  };

  LT.cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  LT.catColor = cat => LT.cssVar("--pin-" + cat);

  const usd = v => "$" + Number(v).toLocaleString(undefined, { maximumFractionDigits: v < 100 ? 2 : 0 });
  // Total first; the per-m² rate underneath when the post gave one.
  // 'computed' totals are rate x plot size, so they're marked "≈".
  LT.priceHTML = function (l) {
    const rate = l.price_per_sqm ? `${usd(l.price_per_sqm)}/m²` : "";
    if (l.price_value) {
      const approx = l.price_basis === "computed";
      return `<div class="price">${approx ? "≈ " : ""}${usd(l.price_value)}` +
        (l.price_currency === "KHR" ? ' <span class="note">(from riel, approx.)</span>' : "") +
        (rate ? `<span class="rate">${rate}${approx ? " × plot size" : ""}</span>` : "") + "</div>";
    }
    if (rate) return `<div class="price">${rate}<span class="rate">total not stated (no plot size)</span></div>`;
    return `<div class="price unset">${l.price_raw ? esc(l.price_raw) : "price not detected"}</div>`;
  };

  LT.tagsHTML = function (l) {
    const t = [];
    if (l.listing_kind) t.push(`<span class="tag">${esc(l.listing_kind)}</span>`);
    if (l.property_type) t.push(`<span class="tag${LT.isLand(l) ? "" : " other"}">${esc(l.property_type)}</span>`);
    if (l.location) t.push(`<span class="tag">${esc(l.location)}</span>`);
    if (l.bedrooms) t.push(`<span class="tag">${esc(l.bedrooms)} bed</span>`);
    if (l.size_text) t.push(`<span class="tag">${esc(l.size_text)}</span>`);
    if (l.pin_tier === "real_link") t.push('<span class="tag exact">&#10003; real map link</span>');
    else if (l.pin_tier === "sangkat_khan")
      t.push(`<span class="tag approx">${l.pin_basis === "site_coordinate" ? "~ approx. site coordinate" : "~ sangkat + khan"}</span>`);
    if (l.date_unknown) t.push('<span class="tag unknown">date unknown</span>');
    return `<div class="tags">${t.join("")}</div>`;
  };

  LT.linksHTML = function (l) {
    const precise = l.pin_tier === "real_link";
    return `<span class="links">` +
      (l.maps_link ? `<a class="link-pill" href="${esc(l.maps_link)}" target="_blank" rel="noopener">${precise ? "map" : "approx. map"}</a>` : "") +
      (l.message_link ? `<a class="link-pill primary" href="${esc(l.message_link)}" target="_blank" rel="noopener">open</a>` : "") +
      `</span>`;
  };

  LT.dateText = l => l.date_unknown ? "date unknown" : (l.posted_at || l.fetched_at || "").slice(0, 10);

  LT.photoHTML = function (l, base, cls) {
    if (!l.photo_paths || !l.photo_paths.length) return "";
    return `<div class="${cls}"><img src="${base}${esc(l.photo_paths[0])}" alt="" loading="lazy" decoding="async"></div>`;
  };

  // Full card for the list page.
  LT.cardHTML = function (l, photoBase) {
    const text = l.raw_text || "";
    return `<article class="card" data-id="${l.id}">
      ${LT.photoHTML(l, photoBase, "photo")}
      <div class="body">
        ${LT.priceHTML(l)}
        ${LT.tagsHTML(l)}
        <div class="text">${esc(text)}</div>
        ${text.length > 220 ? '<button type="button" class="text-toggle">show more</button>' : ""}
        <div class="meta">
          <span class="src">${esc(l.source_name || "")} &middot; ${esc(LT.dateText(l))}${l.posted_by ? " &middot; " + esc(l.posted_by) : ""}</span>
          ${LT.linksHTML(l)}
        </div>
        ${l.contact ? `<div class="contact">contact: ${esc(l.contact)}</div>` : ""}
      </div>
    </article>`;
  };

  // Compact row for the map's area panel.
  LT.miniHTML = function (l, photoBase) {
    return `<div class="mini">
      ${l.photo_paths && l.photo_paths.length ? `<div class="thumb"><img src="${photoBase}${esc(l.photo_paths[0])}" alt="" loading="lazy" decoding="async"></div>` : "<div></div>"}
      <div class="body">
        ${LT.priceHTML(l)}
        ${LT.tagsHTML(l)}
        <div class="text">${esc(l.raw_text || "")}</div>
        <div class="meta" style="padding-top:6px"><span class="src">${esc(l.source_name || "")} &middot; ${esc(LT.dateText(l))}</span>${LT.linksHTML(l)}</div>
      </div>
    </div>`;
  };

  LT.popupHTML = function (l, photoBase) {
    const precise = l.pin_tier === "real_link";
    const note = precise ? "" :
      `<span class="tag approx">approximate &middot; ${l.pin_basis === "site_coordinate" ? "blurred coordinate from the listing site" : "sangkat-level"}</span>`;
    return `<div class="popup-card">
      ${LT.photoHTML(l, photoBase, "photo")}
      ${LT.priceHTML(l)}
      ${LT.tagsHTML(l)}
      ${note && l.pin_basis === "site_coordinate" ? `<div class="tags">${note}</div>` : ""}
      ${l.date_unknown ? '<div class="contact">the site only gives a bulk import date</div>' : ""}
      <div class="text">${esc((l.raw_text || "").slice(0, 200))}</div>
      <div class="links">${LT.linksHTML(l)}</div>
    </div>`;
  };

  LT.formatUpdated = function (iso) {
    const t = new Date(iso);
    return "Updated " + t.toLocaleString(undefined,
      { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  };

  /* ---------- client-side filtering (published site) ---------- */
  LT.populate = function (sel, values) {
    [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })).forEach(v => {
      const o = document.createElement("option");
      o.value = v; o.textContent = v;
      sel.appendChild(o);
    });
  };
  LT.applyFilters = function (form, listings) {
    const v = n => (form.elements[n] ? form.elements[n].value : "");
    const minP = parseFloat(v("min_price")), maxP = parseFloat(v("max_price"));
    const loc = v("location"), ptype = v("property_type"), kind = v("listing_kind");
    const src = v("source_name"), tier = v("pin_tier"), q = v("q").trim().toLowerCase();
    return listings.filter(l => {
      if (!isNaN(minP) && !(l.price_value >= minP)) return false;
      if (!isNaN(maxP) && !(l.price_value <= maxP)) return false;
      if (loc && l.location !== loc) return false;
      if (ptype === "not_land") { if (LT.isLand(l)) return false; }
      else if (ptype && l.property_type !== ptype) return false;
      if (kind && l.listing_kind !== kind) return false;
      if (src && l.source_name !== src) return false;
      if (tier && l.pin_tier !== tier) return false;
      if (q && !(l.raw_text || "").toLowerCase().includes(q)) return false;
      return true;
    });
  };

  /* ---------- price range slider ---------- */
  // Prices run from a few hundred dollars (rent) to millions, so the
  // slider moves through rounded steps instead of a straight line.
  // The far left means "no minimum", the far right "no maximum".
  const PRICE_STEPS = [0, 500, 1000, 2000, 5000, 10000, 20000, 30000, 50000, 75000, 100000,
    150000, 200000, 300000, 500000, 750000, 1000000, 2000000, 5000000, Infinity];
  const fmtMoney = v => v >= 1e6 ? `$${+(v / 1e6).toFixed(2)}M` : v >= 1000 ? `$${+(v / 1000).toFixed(1)}k` : `$${v}`;
  const stepIndex = (v, fallback) => {
    const n = parseFloat(v);
    if (isNaN(n)) return fallback;
    const i = PRICE_STEPS.findIndex(s => s >= n);
    return i < 0 ? PRICE_STEPS.length - 1 : i;
  };
  LT.initPriceRange = function (form) {
    const box = form.querySelector(".price-range");
    if (!box) return;
    const lo = box.querySelector(".pr-min"), hi = box.querySelector(".pr-max");
    const minIn = form.elements.min_price, maxIn = form.elements.max_price;
    const last = PRICE_STEPS.length - 1;
    [lo, hi].forEach(r => { r.min = 0; r.max = last; r.step = 1; });
    const fromInputs = () => {
      lo.value = stepIndex(minIn.value, 0);
      hi.value = stepIndex(maxIn.value, last);
      paint();
    };
    function paint() {
      const a = +lo.value, b = +hi.value;
      box.querySelector(".pr-fill").style.left = (a / last * 100) + "%";
      box.querySelector(".pr-fill").style.right = (100 - b / last * 100) + "%";
      const label = a === 0 && b === last ? "Any"
        : a === 0 ? `up to ${fmtMoney(PRICE_STEPS[b])}`
        : b === last ? `${fmtMoney(PRICE_STEPS[a])}+`
        : `${fmtMoney(PRICE_STEPS[a])} – ${fmtMoney(PRICE_STEPS[b])}`;
      box.querySelector(".pr-value").textContent = label;
    }
    function onInput(e) {
      // keep the two thumbs from crossing
      if (+lo.value > +hi.value) { if (e.target === lo) lo.value = hi.value; else hi.value = lo.value; }
      // when both sit at the right end, let the min thumb be grabbed
      lo.style.zIndex = +lo.value === last ? 3 : 1;
      minIn.value = +lo.value === 0 ? "" : PRICE_STEPS[+lo.value];
      maxIn.value = +hi.value === last ? "" : PRICE_STEPS[+hi.value];
      paint();
    }
    [lo, hi].forEach(r => {
      r.addEventListener("input", onInput);
      r.addEventListener("change", () => { if (!form.classList.contains("sheet-open")) form.requestSubmit(); });
    });
    form.addEventListener("reset", () => { minIn.value = ""; maxIn.value = ""; setTimeout(fromInputs, 0); });
    fromInputs();
  };

  /* ---------- theme toggle ---------- */
  function effectiveTheme() {
    const set = document.documentElement.dataset.theme;
    if (set) return set;
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  LT.onThemeChange = null;
  function paintToggle(btn) {
    const dark = effectiveTheme() === "dark";
    btn.textContent = dark ? "☀" : "☾";
    btn.title = dark ? "Switch to light mode" : "Switch to dark mode";
    btn.setAttribute("aria-label", btn.title);
  }

  /* ---------- styled dropdowns ---------- */
  // Safari won't style a native <select> menu, so each select.field gets a
  // button + list drawn by the page (same look everywhere, ~10 rows then a
  // scroll bar). The real <select> stays in the form, hidden, and keeps the
  // value, so filters and form submits work exactly as before.
  const openDropdowns = new Set();
  document.addEventListener("click", e => openDropdowns.forEach(d => { if (!d.wrap.contains(e.target)) d.close(); }));
  LT.enhanceSelect = function (sel) {
    if (sel.dataset.dd) return;
    sel.dataset.dd = "1";
    const wrap = document.createElement("div");
    wrap.className = "dd";
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.tabIndex = -1;
    sel.setAttribute("aria-hidden", "true");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "field dd-btn";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    const list = document.createElement("div");
    list.className = "dd-list";
    list.setAttribute("role", "listbox");
    if (sel.getAttribute("aria-label")) list.setAttribute("aria-label", sel.getAttribute("aria-label"));
    list.hidden = true;
    wrap.append(btn, list);
    let active = -1;

    const label = () => {
      const o = sel.options[sel.selectedIndex];
      btn.textContent = o ? o.text : "";
      btn.classList.toggle("set", !!sel.value);
      btn.setAttribute("aria-label", (sel.getAttribute("aria-label") || "") + ": " + btn.textContent);
    };
    const setActive = i => {
      const opts = list.children;
      if (!opts.length) return;
      active = Math.max(0, Math.min(opts.length - 1, i));
      [...opts].forEach((o, j) => o.classList.toggle("active", j === active));
      opts[active].scrollIntoView({ block: "nearest" });
    };
    const d = {
      wrap,
      close() {
        list.hidden = true; wrap.classList.remove("open");
        btn.setAttribute("aria-expanded", "false"); openDropdowns.delete(d);
      },
    };
    function open() {
      openDropdowns.forEach(o => o.close());
      list.innerHTML = [...sel.options].map((o, i) =>
        `<div role="option" class="dd-opt${i === sel.selectedIndex ? " on" : ""}" data-i="${i}" aria-selected="${i === sel.selectedIndex}">${esc(o.text)}</div>`).join("");
      list.hidden = false; wrap.classList.add("open");
      btn.setAttribute("aria-expanded", "true"); openDropdowns.add(d);
      setActive(sel.selectedIndex);
    }
    function choose(i) {
      d.close();
      btn.focus();
      if (i === sel.selectedIndex) return;
      sel.selectedIndex = i;
      label();
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    btn.addEventListener("click", () => (list.hidden ? open() : d.close()));
    list.addEventListener("click", e => {
      const o = e.target.closest(".dd-opt");
      if (o) choose(+o.dataset.i);
    });
    list.addEventListener("mousemove", e => {
      const o = e.target.closest(".dd-opt");
      if (o && +o.dataset.i !== active) [...list.children].forEach((x, j) => x.classList.toggle("active", j === +o.dataset.i)), active = +o.dataset.i;
    });
    btn.addEventListener("keydown", e => {
      const isOpen = !list.hidden;
      if (!isOpen && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); open(); return; }
      if (!isOpen) return;
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
      else if (e.key === "Home") { e.preventDefault(); setActive(0); }
      else if (e.key === "End") { e.preventDefault(); setActive(list.children.length - 1); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
      else if (e.key === "Escape" || e.key === "Tab") d.close();
      else if (e.key.length === 1) {
        // type a letter to jump to the next option starting with it
        const k = e.key.toLowerCase(), opts = [...sel.options];
        for (let n = 1; n <= opts.length; n++) {
          const i = (active + n) % opts.length;
          if (opts[i].text.toLowerCase().startsWith(k)) { setActive(i); break; }
        }
      }
    });
    sel.addEventListener("change", label);
    sel._ddLabel = label;
    new MutationObserver(label).observe(sel, { childList: true });
    if (sel.form) sel.form.addEventListener("reset", () => setTimeout(label, 0));
    label();
  };

  /* ---------- filter form: chips + phone sheet ---------- */
  LT.initFilters = function (form) {
    const field = name => form.elements[name];
    LT.initPriceRange(form);
    form.querySelectorAll("select.field").forEach(LT.enhanceSelect);

    // Chips mirror a select: clicking sets it and submits.
    form.querySelectorAll(".chips[data-for]").forEach(group => {
      const sel = field(group.dataset.for);
      const sync = () => group.querySelectorAll(".chip").forEach(c =>
        c.classList.toggle("on", c.dataset.value === (sel ? sel.value : "")));
      group.addEventListener("click", e => {
        const chip = e.target.closest(".chip");
        if (!chip || !sel) return;
        sel.value = chip.dataset.value;
        if (sel._ddLabel) sel._ddLabel();
        sync();
        form.requestSubmit();
      });
      if (sel) sel.addEventListener("change", sync);
      form.addEventListener("reset", () => setTimeout(sync, 0));
      sync();
    });

    // Phone: advanced filters in a bottom sheet.
    const toggle = form.querySelector(".more-toggle");
    const more = form.querySelector(".more");
    const countActive = () => {
      if (!toggle || !more) return;
      const els = [...more.querySelectorAll("input, select")].filter(el => !el.hidden && el.name && el.value);
      const n = els.filter(el => el.name !== "max_price" || !form.elements.min_price.value).length;
      toggle.textContent = n ? `Filters · ${n}` : "Filters";
    };
    if (toggle) toggle.addEventListener("click", () => form.classList.add("sheet-open"));
    // Desktop: dropdowns apply as soon as they change. In the phone sheet
    // they wait for "Apply".
    if (more) more.querySelectorAll("select").forEach(sel => sel.addEventListener("change", () => {
      if (!form.classList.contains("sheet-open")) form.requestSubmit();
    }));
    form.querySelectorAll("[data-close-sheet]").forEach(b =>
      b.addEventListener("click", () => form.classList.remove("sheet-open")));
    form.addEventListener("submit", () => { form.classList.remove("sheet-open"); countActive(); });
    form.addEventListener("reset", () => setTimeout(countActive, 0));
    form.addEventListener("click", e => { if (e.target === form) form.classList.remove("sheet-open"); });
    countActive();
  };

  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("theme-toggle");
    if (btn) {
      paintToggle(btn);
      btn.addEventListener("click", () => {
        const next = effectiveTheme() === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("lt-theme", next); } catch (e) {}
        paintToggle(btn);
        if (LT.onThemeChange) LT.onThemeChange();
      });
    }
    // "show more" on long post texts
    document.addEventListener("click", e => {
      const b = e.target.closest(".text-toggle");
      if (!b) return;
      const card = b.closest(".card");
      card.classList.toggle("expanded");
      b.textContent = card.classList.contains("expanded") ? "show less" : "show more";
    });
  });
})();
