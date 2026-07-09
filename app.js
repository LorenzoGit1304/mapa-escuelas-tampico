const schools = window.SCHOOLS || [];
const tampicoCenter = [22.255, -97.875];

const map = L.map("map", {
  zoomControl: false,
}).setView(tampicoCenter, 12);

L.control.zoom({ position: "topright" }).addTo(map);

const baseLayers = {
  Calles: L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 19,
      attribution:
        "Tiles &copy; Esri &mdash; Source: Esri, OpenStreetMap, HERE, Garmin, FAO, NOAA, USGS",
    }
  ),
  Claro: L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    subdomains: "abcd",
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }),
  OpenStreetMap: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }),
};

baseLayers.Calles.addTo(map);
L.control.layers(baseLayers, null, { position: "topright", collapsed: false }).addTo(map);

const markerLayer = L.layerGroup().addTo(map);
const markers = new Map();
let activeId = null;

const elements = {
  total: document.querySelector("#totalSchools"),
  visible: document.querySelector("#visibleSchools"),
  review: document.querySelector("#reviewSchools"),
  search: document.querySelector("#searchInput"),
  level: document.querySelector("#levelFilter"),
  turn: document.querySelector("#turnFilter"),
  includeReview: document.querySelector("#includeReview"),
  list: document.querySelector("#schoolList"),
  reset: document.querySelector("#resetView"),
};

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function uniqueValues(key) {
  return [...new Set(schools.map((school) => school[key]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es")
  );
}

function fillSelect(select, label, values) {
  select.innerHTML = `<option value="">${label}</option>`;
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });
}

function markerClass(school) {
  if (school.geocodeStatus !== "ok") return "marker-review";
  return normalize(school.nivel).includes("preescolar") ? "marker-pre" : "marker-pri";
}

function levelClass(school) {
  if (school.geocodeStatus !== "ok") return "review";
  return normalize(school.nivel).includes("preescolar") ? "preescolar" : "primaria";
}

function makeIcon(school) {
  const label = normalize(school.nivel).includes("preescolar") ? "P" : "E";
  return L.divIcon({
    className: "",
    html: `<div class="marker-pin ${markerClass(school)}"><span>${label}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
  });
}

function popupHtml(school) {
  const score = Math.round(school.geocodeScore || 0);
  const status =
    school.geocodeStatus === "ok"
      ? `Ubicación estimada (${score}%)`
      : `Revisar ubicación (${score}%)`;
  return `
    <div class="popup">
      <h3>${school.escuela}</h3>
      <p><strong>CCT:</strong> ${school.cct} · <strong>Nivel:</strong> ${school.nivel} · <strong>Turno:</strong> ${school.turno}</p>
      <p><strong>Domicilio:</strong> ${school.domicilio}</p>
      <p><strong>Director:</strong> ${school.director || "Sin dato"}</p>
      <p><strong>Teléfono:</strong> ${school.telefono || "Sin dato"}</p>
      <p><strong>Geocodificación:</strong> ${status}</p>
      <p><strong>Referencia:</strong> ${school.geocodeAddress || "Sin referencia"}</p>
    </div>
  `;
}

function getFilteredSchools() {
  const query = normalize(elements.search.value);
  const level = elements.level.value;
  const turn = elements.turn.value;
  const includeReview = elements.includeReview.checked;

  return schools.filter((school) => {
    const haystack = normalize(
      `${school.escuela} ${school.cct} ${school.domicilio} ${school.director} ${school.geocodeAddress}`
    );
    return (
      (!query || haystack.includes(query)) &&
      (!level || school.nivel === level) &&
      (!turn || school.turno === turn) &&
      (includeReview || school.geocodeStatus === "ok") &&
      school.lat &&
      school.lng
    );
  });
}

function focusSchool(id) {
  const school = schools.find((item) => item.id === id);
  const marker = markers.get(id);
  if (!school || !marker) return;

  activeId = id;
  map.setView([school.lat, school.lng], 16, { animate: true });
  marker.openPopup();
  renderList(getFilteredSchools());
}

function renderMarkers(filtered) {
  markerLayer.clearLayers();
  markers.clear();

  filtered.forEach((school) => {
    const marker = L.marker([school.lat, school.lng], { icon: makeIcon(school) })
      .bindPopup(popupHtml(school))
      .on("click", () => {
        activeId = school.id;
        renderList(getFilteredSchools());
      });
    markers.set(school.id, marker);
    markerLayer.addLayer(marker);
  });
}

function renderList(filtered) {
  elements.list.innerHTML = "";

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No hay escuelas que coincidan con los filtros.";
    elements.list.appendChild(empty);
    return;
  }

  filtered.forEach((school) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `school-card${activeId === school.id ? " active" : ""}`;
    button.addEventListener("click", () => focusSchool(school.id));

    const statusText = school.geocodeStatus === "ok" ? school.nivel : "Revisar";
    button.innerHTML = `
      <div class="school-title">
        <span>${school.escuela}</span>
        <span class="badge ${levelClass(school)}">${statusText}</span>
      </div>
      <div class="school-meta">${school.cct} · Turno ${school.turno || "s/d"} · Zona ${school.zona || "s/d"}</div>
      <div class="school-address">${school.domicilio}</div>
    `;
    elements.list.appendChild(button);
  });
}

function fitInitialView(filtered) {
  const reliable = filtered.filter((school) => school.geocodeStatus === "ok");
  const points = reliable.length ? reliable : filtered;
  if (!points.length) {
    map.setView(tampicoCenter, 12);
    return;
  }

  const bounds = L.latLngBounds(points.map((school) => [school.lat, school.lng]));
  map.fitBounds(bounds.pad(0.12), { maxZoom: 13 });
}

function update() {
  const filtered = getFilteredSchools();
  elements.visible.textContent = filtered.length;
  renderMarkers(filtered);
  renderList(filtered);
}

function resetView() {
  activeId = null;
  const filtered = getFilteredSchools();
  renderList(filtered);
  fitInitialView(filtered);
}

fillSelect(elements.level, "Todos los niveles", uniqueValues("nivel"));
fillSelect(elements.turn, "Todos los turnos", uniqueValues("turno"));

elements.total.textContent = schools.length;
elements.review.textContent = schools.filter((school) => school.geocodeStatus !== "ok").length;

[elements.search, elements.level, elements.turn, elements.includeReview].forEach((control) => {
  control.addEventListener("input", () => {
    activeId = null;
    update();
    fitInitialView(getFilteredSchools());
  });
});

elements.reset.addEventListener("click", resetView);

update();
fitInitialView(getFilteredSchools());
setTimeout(() => {
  map.invalidateSize();
  fitInitialView(getFilteredSchools());
}, 100);
