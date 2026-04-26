(function () {
  const FALLBACK_IMAGE =
    "https://images.unsplash.com/photo-1558370781-d6196949e317?auto=format&fit=crop&w=1200&q=80";

  const fieldNames = {
    id: ["id", "identifier", "placeId", "place_id"],
    name: ["name", "nombre", "title", "titulo", "label"],
    address: ["address", "direccion", "street", "calle"],
    district: ["district", "barrio", "zone", "zona"],
    category: ["category", "categoria", "type", "tipo"],
    price: ["price", "precio", "amount", "importe", "cost", "coste", "tarifa"],
    free: ["free", "gratis", "esGratis", "is_free", "gratuito"],
    interests: ["interests", "intereses", "interest", "interes"],
    visitTime: ["visit_time", "tiempoVisita", "tiempo", "duration", "duracion", "minutes"],
    lat: ["lat", "latitud", "latitude"],
    lon: ["lon", "longitud", "lng", "longitude"],
    url: ["url", "web", "website", "official_url", "sitio_web"],
    events: ["events_in_zone", "events", "eventos"],
    fares: ["tariffs", "fares", "tarifas", "tickets", "entradas"],
    hours: ["opening_hours", "horarios", "hours", "schedule"],
  };

  const raw = (item, keys) => {
    if (!item) return undefined;
    for (const key of keys) {
      if (item[key] !== undefined && item[key] !== null && item[key] !== "") return item[key];
    }
    return undefined;
  };

  const cleanText = (value, fallback = "No disponible") => {
    if (value === undefined || value === null || value === "") return fallback;
    const text = String(value).trim();
    if (!text || ["undefined", "null"].includes(text.toLowerCase())) return fallback;
    if (/^https?:\/\//i.test(text) || text.includes("#")) {
      const tail = text.split(/[\/#]/).filter(Boolean).pop() || "";
      return tail.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ") || fallback;
    }
    return text.replace(/_/g, " ");
  };

  const toNumber = (value) => {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value !== "string") return null;
    const normalized = value.replace(",", ".").match(/-?\d+(\.\d+)?/);
    return normalized ? Number(normalized[0]) : null;
  };

  const toBool = (value) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1;
    if (typeof value === "string") return ["true", "si", "sí", "gratis", "1"].includes(value.trim().toLowerCase());
    return false;
  };

  const toList = (value) => {
    if (Array.isArray(value)) return value.filter(Boolean);
    if (value === undefined || value === null || value === "") return [];
    if (typeof value === "boolean") return value ? [true] : [];
    return String(value)
      .split("|")
      .map((item) => item.trim())
      .filter(Boolean);
  };

  const normalizePlace = (place = {}) => {
    const price = toNumber(raw(place, fieldNames.price));
    const free = toBool(raw(place, fieldNames.free)) || price === 0;
    const events = toList(raw(place, fieldNames.events));
    const interests = toList(raw(place, fieldNames.interests)).map((item) => cleanText(item, ""));
    return {
      ...place,
      id: cleanText(raw(place, fieldNames.id), ""),
      name: cleanText(raw(place, fieldNames.name), "Lugar sin nombre"),
      address: cleanText(raw(place, fieldNames.address), "No disponible"),
      district: cleanText(raw(place, fieldNames.district), "Barrio no especificado"),
      category: cleanText(raw(place, fieldNames.category), "No disponible"),
      price,
      free,
      visitTime: toNumber(raw(place, fieldNames.visitTime)),
      lat: toNumber(raw(place, fieldNames.lat)),
      lon: toNumber(raw(place, fieldNames.lon)),
      url: raw(place, fieldNames.url),
      interests,
      events,
      hasEvents: events.length > 0 || toBool(place.has_events || place.hasEvents),
      fares: raw(place, fieldNames.fares) || [],
      hours: raw(place, fieldNames.hours) || [],
    };
  };

  const escapeHtml = (value) =>
    cleanText(value, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");

  const getName = (place) => normalizePlace(place).name;
  const getCategory = (place) => normalizePlace(place).category;
  const getAddress = (place) => normalizePlace(place).address;
  const getDistrict = (place) => normalizePlace(place).district;
  const getPrice = (place) => normalizePlace(place).price;
  const isFree = (place) => normalizePlace(place).free;
  const getVisitTime = (place) => normalizePlace(place).visitTime;
  const getLat = (place) => normalizePlace(place).lat;
  const getLon = (place) => normalizePlace(place).lon;

  const formatPrice = (place) => {
    const normalized = normalizePlace(place);
    if (normalized.free) return "Gratis";
    if (normalized.price !== null) return `Desde ${normalized.price.toLocaleString("es-ES")}€`;
    return "Tarifa no disponible";
  };

  const formatTime = (minutes) => {
    const value = toNumber(minutes);
    if (value === null) return "Tiempo no indicado";
    if (value < 60) return `${Math.round(value)} min`;
    const hours = Math.floor(value / 60);
    const rest = Math.round(value % 60);
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  };

  const formatDistance = (km) => {
    const value = toNumber(km);
    if (value === null) return "Distancia no disponible";
    if (value < 1) return `${Math.round(value * 1000)} m`;
    return `${value.toFixed(1).replace(".", ",")} km`;
  };

  const IMAGE_BASE = "../data/resources/";

  const resolveImage = (idOrName) => {
    const map = window.TurismoPlaceImages;
    const key = cleanText(idOrName, "").replace(/\s/g, "");
    if (map && key && map[key]) return IMAGE_BASE + map[key];
    return FALLBACK_IMAGE;
  };

  const getPlaceImage = (placeNameOrId) => resolveImage(placeNameOrId);

  const setImageFallback = (img) => {
    img.onerror = null;
    img.src = FALLBACK_IMAGE;
  };

  const renderLoading = (container, message = "Cargando...") => {
    container.innerHTML = `<div class="loading-state">${escapeHtml(message)}</div>`;
  };

  const renderEmptyState = (container, message = "No encontramos resultados.") => {
    container.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
  };

  const renderInsights = (places) => {
    const normalized = places.map(normalizePlace);
    const freeCount = normalized.filter((place) => place.free).length;
    const times = normalized.map((place) => place.visitTime).filter((time) => time !== null);
    const prices = normalized.map((place) => place.price).filter((price) => price !== null);
    const zones = normalized.reduce((acc, place) => {
      if (place.district !== "Barrio no especificado") acc[place.district] = (acc[place.district] || 0) + 1;
      return acc;
    }, {});
    const avgTime = times.length ? Math.round(times.reduce((sum, time) => sum + time, 0) / times.length) : null;
    const avgPrice = prices.length ? prices.reduce((sum, price) => sum + price, 0) / prices.length : null;
    const topZone = Object.entries(zones).sort((a, b) => b[1] - a[1])[0]?.[0];
    return `${normalized.length} lugares encontrados · ${freeCount} gratuitos · Tiempo medio: ${formatTime(avgTime)}${
      avgPrice !== null ? ` · Precio medio: ${avgPrice.toLocaleString("es-ES", { maximumFractionDigits: 1 })}€` : ""
    }${topZone ? ` · Zona destacada: ${topZone}` : ""}`;
  };

  const renderBadges = (place) => {
    const badges = [];
    if (place.free) badges.push('<span class="badge badge-free">Gratis</span>');
    if (place.hasEvents) badges.push('<span class="badge">Eventos cerca</span>');
    place.interests.slice(0, 2).forEach((interest) => {
      if (/cultur|historia|gastronom/i.test(interest)) badges.push(`<span class="badge">${escapeHtml(interest)}</span>`);
    });
    return badges.length ? `<div class="badge-row">${badges.join("")}</div>` : "";
  };

  const createPlaceCard = (place, onSelect) => {
    const normalized = normalizePlace(place);
    const card = document.createElement("article");
    card.className = "place-card";
    card.innerHTML = `
      <button type="button" aria-label="Ver detalle de ${escapeHtml(normalized.name)}">
        <div class="place-image">
          <img loading="lazy" src="${resolveImage(normalized.id || normalized.name)}" alt="${escapeHtml(normalized.name)}" />
          ${normalized.hasEvents ? '<span class="event-badge">Eventos cerca</span>' : ""}
        </div>
        <div class="place-body">
          <span class="category-pill">${escapeHtml(normalized.category)}</span>
          <h3>${escapeHtml(normalized.name)}</h3>
          ${renderBadges(normalized)}
          <div class="place-meta">
            <span>${escapeHtml(normalized.district)}</span>
            <span>${escapeHtml(normalized.address)}</span>
            <span>${formatTime(normalized.visitTime)}</span>
          </div>
          <div class="place-footer">
            <span class="price">${formatPrice(normalized)}</span>
            <span class="detail-link">Ver detalle</span>
          </div>
        </div>
      </button>
    `;
    card.querySelector("img").addEventListener("error", (event) => setImageFallback(event.currentTarget));
    card.querySelector("button").addEventListener("click", () => onSelect?.(place));
    return card;
  };

  const renderPlaceCards = (places, container, onSelect) => {
    const normalized = places.map(normalizePlace);
    if (!normalized.length) {
      renderEmptyState(container, "No encontramos lugares con esos filtros. Prueba a cambiar la busqueda.");
      return;
    }
    container.innerHTML = "";
    const fragment = document.createDocumentFragment();
    normalized.forEach((place) => fragment.appendChild(createPlaceCard(place, onSelect)));
    container.appendChild(fragment);
  };

  const renderMiniCards = (places, options = {}) => {
    const normalized = places.map(normalizePlace).filter((place) => place.name);
    if (!normalized.length) return "";
    return `
      <div class="mini-grid">
        ${normalized
          .map(
            (place) => `
              <article class="mini-card">
                <strong>${escapeHtml(place.name)}</strong>
                <span>${escapeHtml(options.subtitle?.(place) || place.district)}</span>
                ${options.action ? `<button class="small-detail" type="button" data-mini-detail="${escapeHtml(place.id)}">Ver detalle</button>` : ""}
              </article>
            `
          )
          .join("")}
      </div>
    `;
  };

  const renderEvents = (events) => {
    if (!Array.isArray(events) || !events.length) return "";
    return `
      <section class="detail-section">
        <h3>Eventos en esta zona</h3>
        <div class="mini-grid">
          ${events
            .map(
              (event) => `
                <article class="mini-card">
                  <strong>${escapeHtml(raw(event, fieldNames.name) || event.name || "Plan disponible")}</strong>
                  <span>${escapeHtml(event.type || event.tipo || "Actividad destacada")}</span>
                  <span>${escapeHtml(event.date_start || event.fechaInicio || event.month_start || event.mesInicio || "Fecha por confirmar")}</span>
                  ${event.url ? `<a class="detail-link" href="${escapeHtml(event.url)}" target="_blank" rel="noreferrer">Web oficial</a>` : ""}
                </article>
              `
            )
            .join("")}
        </div>
      </section>
    `;
  };

  const renderFares = (place) => {
    const normalized = normalizePlace(place);
    if (!Array.isArray(normalized.fares) || !normalized.fares.length) {
      return `<section class="detail-section"><h3>Tarifas</h3><p class="insights">${formatPrice(normalized)}</p></section>`;
    }
    return `
      <section class="detail-section">
        <h3>Tarifas</h3>
        <div class="mini-grid">
          ${normalized.fares
            .map((fare) => {
              const name = cleanText(fare.collective || fare.name || fare.tipo || fare.label, "Visitante general");
              const amount = toNumber(fare.amount ?? fare.price ?? fare.precio);
              const price = fare.free || fare.gratis || amount === 0 ? "Gratis" : amount !== null ? `${amount.toLocaleString("es-ES")}€` : "Tarifa no disponible";
              const condition = cleanText(fare.condition || fare.condicion || "", "");
              return `<article class="mini-card"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(price)}</span>${condition ? `<small>${escapeHtml(condition)}</small>` : ""}</article>`;
            })
            .join("")}
        </div>
      </section>
    `;
  };

  const renderHours = (hours) => {
    if (!Array.isArray(hours) || !hours.length) {
      return `<section class="detail-section"><h3>Horario de visita</h3><p class="insights">Horario variable. Consulta la web oficial antes de la visita.</p></section>`;
    }
    return `
      <section class="detail-section">
        <h3>Horario de visita</h3>
        <div class="mini-grid">
          ${hours
            .map((hour) => {
              const label = cleanText(hour.label || hour.dia || "Horario", "Horario");
              const opening = cleanText(hour.opening || hour.apertura, "");
              const closing = cleanText(hour.closing || hour.cierre, "");
              const notes = cleanText(hour.notes || hour.observaciones, "");
              const time = hour.unavailable ? "Horario variable" : opening && closing ? `${opening.slice(0, 5)} - ${closing.slice(0, 5)}` : "Consultar horario";
              return `<article class="mini-card"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(time)}</span>${notes ? `<small>${escapeHtml(notes)}</small>` : ""}</article>`;
            })
            .join("")}
        </div>
      </section>
    `;
  };

  const renderPlaceModal = (place, options = {}) => {
    const normalized = normalizePlace(place);
    const website =
      normalized.url && /^https?:\/\//i.test(String(normalized.url))
        ? `<a class="detail-link" href="${escapeHtml(normalized.url)}" target="_blank" rel="noreferrer">Web oficial</a>`
        : "No disponible";

    return `
      <div class="detail-hero">
        <img src="${resolveImage(normalized.id || normalized.name)}" alt="${escapeHtml(normalized.name)}" onerror="window.sevillaUi.handleImageError(this)" />
        <div class="detail-title">
          <span class="category-pill">${escapeHtml(normalized.category)}</span>
          <h2 id="detail-title">${escapeHtml(normalized.name)}</h2>
          <p>${escapeHtml(normalized.district)}</p>
        </div>
      </div>
      <div class="detail-content">
        <div class="detail-grid">
          <div class="detail-item"><span>Direccion</span><strong>${escapeHtml(normalized.address)}</strong></div>
          <div class="detail-item"><span>Barrio</span><strong>${escapeHtml(normalized.district)}</strong></div>
          <div class="detail-item"><span>Precio</span><strong>${formatPrice(normalized)}</strong></div>
          <div class="detail-item"><span>Tiempo estimado</span><strong>${formatTime(normalized.visitTime)}</strong></div>
          <div class="detail-item"><span>Web oficial</span><strong>${website}</strong></div>
        </div>
        ${renderFares(normalized)}
        ${renderHours(normalized.hours)}
        ${renderEvents(normalized.events)}
        ${
          options.nearby?.length
            ? `<section class="detail-section"><h3>Cerca de aqui</h3>${renderMiniCards(options.nearby, {
                subtitle: (item) => `${formatDistance(item.distance_km || item.distanceKm || 0)} · ${item.district}`,
                action: true,
              })}</section>`
            : ""
        }
        ${
          options.recommendations?.length
            ? `<section class="detail-section"><h3>Tambien te gustaria</h3>${renderMiniCards(options.recommendations, {
                subtitle: (item) => `${item.category} · ${item.district} · ${formatPrice(item)}`,
                action: true,
              })}</section>`
            : ""
        }
        <button class="btn btn-primary" type="button" data-add-route="${escapeHtml(normalized.id)}">Añadir a mi ruta</button>
      </div>
    `;
  };

  const routePlaces = (route) => route?.places || route?.lugares || route?.stops || [];

  const renderRouteSummary = (route) => {
    const places = routePlaces(route).map(normalizePlace);
    const totalMinutes = toNumber(route?.total_minutes ?? route?.totalMinutes) ?? places.reduce((sum, place) => sum + (place.visitTime || 0), 0);
    const totalDistance = toNumber(route?.total_distance_km ?? route?.totalDistanceKm) ?? 0;
    const totalCost = toNumber(route?.total_price ?? route?.totalPrice) ?? places.reduce((sum, place) => sum + (place.free ? 0 : place.price || 0), 0);
    return `
      <article><span>Duracion total</span><strong>${formatTime(totalMinutes)}</strong></article>
      <article><span>Coste estimado</span><strong>${totalCost ? `${totalCost.toLocaleString("es-ES")}€` : "Gratis"}</strong></article>
      <article><span>Distancia aprox.</span><strong>${formatDistance(totalDistance)}</strong></article>
      <article><span>Lugares</span><strong>${places.length}</strong></article>
    `;
  };

  const renderRouteTimeline = (route) => {
    const places = routePlaces(route).map(normalizePlace);
    if (!places.length) {
      return '<li class="empty-state">No encontramos una ruta con esos filtros. Prueba a ampliar la duracion o quitar algun filtro.</li>';
    }
    return places
      .map((place, index) => {
        const distance = index === 0 ? "Inicio" : `${formatDistance(place.distance_from_previous_km ?? place.distanceFromPreviousKm ?? place.distanceKm ?? 0)} desde el anterior`;
        return `
          <li class="route-stop">
            <span class="route-number">${index + 1}</span>
            <div>
              <h3>${escapeHtml(place.name)}</h3>
              <p>${escapeHtml(place.district)}</p>
              <div class="route-stop-meta">
                <span>${formatTime(place.visitTime)}</span>
                <span>${formatPrice(place)}</span>
                <span>${escapeHtml(distance)}</span>
              </div>
            </div>
            <button class="small-detail" type="button" data-route-detail="${escapeHtml(place.id)}">Ver detalle</button>
          </li>
        `;
      })
      .join("");
  };

  const fillDatalist = (element, values) => {
    if (!element) return;
    element.innerHTML = values.map((value) => `<option value="${escapeHtml(value)}"></option>`).join("");
  };

  const uniqueValues = (places, key) =>
    [...new Set(places.map((place) => normalizePlace(place)[key]).filter((value) => value && !value.toLowerCase().includes("no disponible") && !value.toLowerCase().includes("no especificado")))].sort((a, b) =>
      a.localeCompare(b, "es")
    );

  window.sevillaUi = {
    FALLBACK_IMAGE,
    cleanText,
    normalizePlace,
    getName,
    getCategory,
    getAddress,
    getDistrict,
    getPrice,
    isFree,
    getVisitTime,
    getLat,
    getLon,
    formatPrice,
    formatTime,
    formatDistance,
    getPlaceImage,
    renderPlaceCards,
    renderPlaceModal,
    renderInsights,
    renderRouteSummary,
    renderRouteTimeline,
    renderLoading,
    renderEmptyState,
    fillDatalist,
    uniqueValues,
    escapeHtml,
    toNumber,
    handleImageError: setImageFallback,
  };
})();
