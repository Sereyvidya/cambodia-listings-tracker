/* Shared map rendering for docs/map.html and templates/map.html.
 *
 * Exact pins (real map link) and blurred site coordinates are drawn one
 * circle per listing. Listings placed only by sangkat + khan all sit on the
 * same sangkat center point, so instead of stacking them we draw ONE area
 * marker per point: a count badge (ring split by pin color) plus a soft
 * dashed circle, and clicking it lists those listings in a side panel.
 * Everything goes into one markercluster group; cluster badges show the
 * real listing count and the same color split.
 */
(function () {
  const LT = window.LT;
  const CATS = ["exact", "approx", "other", "unknown"];
  const AREA_RADIUS_M = 600;     // drawn size of an approximate area
  const AREA_MIN_ZOOM = 13;      // shaded circles only when zoomed in

  function ringGradient(counts) {
    const total = CATS.reduce((s, c) => s + (counts[c] || 0), 0) || 1;
    let at = 0;
    const stops = [];
    CATS.forEach(c => {
      const n = counts[c] || 0;
      if (!n) return;
      const end = at + (n / total) * 360;
      stops.push(`${LT.catColor(c)} ${at}deg ${end}deg`);
      at = end;
    });
    return `conic-gradient(${stops.join(",")})`;
  }

  function badgeIcon(cls, counts, total, label) {
    const size = Math.round(32 + Math.min(total, 60) * 0.35);
    return L.divIcon({
      className: "leaflet-div-icon lt-icon",
      iconSize: [size, size],
      html: `<div class="${cls}" style="width:${size}px;height:${size}px;background:${ringGradient(counts)}" title="${LT.esc(label)}"><span>${total}</span></div>`,
    });
  }

  window.ListingsMap = function (el, opts) {
    const photoBase = opts.photoBase;
    const panel = opts.panel;
    const map = L.map(el, { zoomControl: true }).setView([11.5564, 104.9282], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    let cluster = null;
    let areas = L.layerGroup();
    let lastListings = [];

    function makeCluster() {
      return L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 50,
        spiderfyOnMaxZoom: true,
        disableClusteringAtZoom: 16,
        iconCreateFunction(c) {
          const counts = {};
          let total = 0;
          c.getAllChildMarkers().forEach(m => {
            const mc = m.options.ltCounts;
            CATS.forEach(k => { counts[k] = (counts[k] || 0) + (mc[k] || 0); });
            total += m.options.ltTotal;
          });
          return badgeIcon("cl-badge", counts, total, `${total} listings`);
        },
      });
    }

    function openPanel(group) {
      if (!panel) return;
      const first = group.items[0];
      const where = [first.sangkat, first.khan].filter(Boolean).join(", ") || first.location || "This area";
      panel.querySelector(".panel-title").textContent = where;
      panel.querySelector(".panel-sub").textContent =
        `${group.items.length} listing${group.items.length === 1 ? "" : "s"} · approximate: the post names the sangkat and khan, so the pin is the sangkat's center, not the plot`;
      panel.querySelector(".panel-list").innerHTML = group.items.map(l => LT.miniHTML(l, photoBase)).join("");
      panel.querySelector(".panel-list").scrollTop = 0;
      panel.classList.add("open");
    }
    if (panel) {
      panel.querySelector(".panel-close").addEventListener("click", () => panel.classList.remove("open"));
      map.on("click", () => panel.classList.remove("open"));
    }

    function render(listings, fit) {
      lastListings = listings;
      if (cluster) map.removeLayer(cluster);
      map.removeLayer(areas);
      cluster = makeCluster();
      areas = L.layerGroup();
      if (panel) panel.classList.remove("open");

      const groups = new Map();
      listings.forEach(l => {
        if (l.lat == null || l.lon == null) return;
        const cat = LT.pinCat(l);
        const stacked = l.pin_tier === "sangkat_khan" && l.pin_basis !== "site_coordinate";
        if (stacked) {
          const key = Number(l.lat).toFixed(5) + "," + Number(l.lon).toFixed(5);
          if (!groups.has(key)) groups.set(key, { lat: l.lat, lon: l.lon, items: [], counts: {} });
          const g = groups.get(key);
          g.items.push(l);
          g.counts[cat] = (g.counts[cat] || 0) + 1;
          return;
        }
        const m = L.circleMarker([l.lat, l.lon], {
          radius: 8, weight: 2, color: "#fff",
          fillColor: LT.catColor(cat), fillOpacity: 0.95,
          ltCounts: { [cat]: 1 }, ltTotal: 1,
        });
        m.bindPopup(() => LT.popupHTML(l, photoBase), { maxWidth: 270 });
        cluster.addLayer(m);
      });

      const approxColor = LT.catColor("approx");
      groups.forEach(g => {
        const n = g.items.length;
        const label = `${n} approximate listing${n === 1 ? "" : "s"}`;
        const m = L.marker([g.lat, g.lon], {
          icon: badgeIcon("area-badge", g.counts, n, label),
          ltCounts: g.counts, ltTotal: n,
          keyboard: true, title: label,
        });
        m.on("click", e => { L.DomEvent.stopPropagation(e); openPanel(g); });
        cluster.addLayer(m);
        areas.addLayer(L.circle([g.lat, g.lon], {
          radius: AREA_RADIUS_M, interactive: false,
          color: approxColor, weight: 1.5, dashArray: "5 5", opacity: 0.6,
          fillColor: approxColor, fillOpacity: 0.08,
        }));
      });

      map.addLayer(cluster);
      updateAreas();
      if (fit && cluster.getLayers().length) {
        setTimeout(() => {
          map.invalidateSize();
          map.fitBounds(cluster.getBounds().pad(0.15), { maxZoom: 15 });
        }, 0);
      }
    }

    function updateAreas() {
      if (map.getZoom() >= AREA_MIN_ZOOM) { if (!map.hasLayer(areas)) areas.addTo(map); }
      else if (map.hasLayer(areas)) map.removeLayer(areas);
    }
    map.on("zoomend", updateAreas);

    // Colors come from CSS variables, so redraw when the theme flips.
    LT.onThemeChange = () => render(lastListings, false);

    return { map, render };
  };
})();
