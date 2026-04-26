(function () {
  const api = window.sevillaApi;
  const ui = window.sevillaUi;
  const selectedKey = "sevilla.selectedPlaces";

  const elements = {
    form: document.querySelector("#route-form"),
    interest: document.querySelector("#route-interest"),
    category: document.querySelector("#route-category"),
    district: document.querySelector("#route-district"),
    free: document.querySelector("#route-free"),
    budget: document.querySelector("#route-budget"),
    maxMinutes: document.querySelector("#route-max-minutes"),
    maxPlaces: document.querySelector("#route-max-places"),
    visitorType: document.querySelector("#route-visitor-type"),
    events: document.querySelector("#route-events"),
    categoryOptions: document.querySelector("#route-category-options"),
    districtOptions: document.querySelector("#route-district-options"),
    clearSaved: document.querySelector("#clear-saved-route"),
    saved: document.querySelector("#saved-route"),
    status: document.querySelector("#route-status"),
    summary: document.querySelector("#route-summary"),
    explanation: document.querySelector("#route-explanation"),
    timeline: document.querySelector("#route-timeline"),
  };

  let allPlaces = [];

  const readFilters = () => ({
    category: elements.category.value.trim(),
    district: elements.district.value.trim(),
    interest: elements.interest.value.trim(),
    free: elements.free.checked ? "true" : "",
    max_budget: elements.budget.value || "",
    max_minutes: elements.maxMinutes.value || "120",
    max_places: elements.maxPlaces.value || "4",
    visitor_type: elements.visitorType.value || "",
    prefer_events: elements.events.checked ? "true" : "",
  });

  const routePlaces = (route) => route?.places || route?.lugares || [];

  const savedPlaces = () => JSON.parse(localStorage.getItem(selectedKey) || "[]").map(ui.normalizePlace);

  const estimateRouteFromPlaces = () => {
    const filters = readFilters();
    const budget = ui.toNumber(elements.budget.value);
    const maxMinutes = ui.toNumber(filters.max_minutes) || 120;
    const maxPlaces = ui.toNumber(filters.max_places) || 4;
    let totalMinutes = 0;
    let totalCost = 0;

    const selected = savedPlaces();
    const selectedIds = new Set(selected.map((place) => place.id));
    const candidates = [...selected, ...allPlaces.map(ui.normalizePlace).filter((place) => !selectedIds.has(place.id))]
      .filter((place) => !filters.category || place.category.toLowerCase().includes(filters.category.toLowerCase()))
      .filter((place) => !filters.district || place.district.toLowerCase().includes(filters.district.toLowerCase()))
      .filter((place) => !elements.free.checked || place.free)
      .filter((place) => budget === null || place.free || (place.price !== null && place.price <= budget))
      .slice(0, maxPlaces * 3);

    const places = [];
    for (const place of candidates) {
      const minutes = place.visitTime || 45;
      const cost = place.free ? 0 : place.price || 0;
      if (totalMinutes + minutes > maxMinutes || (budget !== null && totalCost + cost > budget)) continue;
      places.push({ ...place, distance_from_previous_km: places.length ? 0 : 0 });
      totalMinutes += minutes;
      totalCost += cost;
      if (places.length >= maxPlaces) break;
    }

    return {
      total_minutes: totalMinutes,
      total_distance_km: 0,
      places,
      message: places.length ? "" : "No encontramos una ruta con esos filtros. Prueba a ampliar la duracion o quitar algun filtro.",
    };
  };

  const buildExplanation = (route) => {
    const places = routePlaces(route).map(ui.normalizePlace);
    const reasons = [];
    const maxMinutes = ui.toNumber(elements.maxMinutes.value);
    const totalMinutes = ui.toNumber(route?.total_minutes ?? route?.totalMinutes);
    if (maxMinutes && totalMinutes !== null && totalMinutes <= maxMinutes) reasons.push("Está dentro de tu duración máxima.");
    if (elements.free.checked || places.some((place) => place.free)) reasons.push("Incluye lugares gratuitos.");
    if ((ui.toNumber(route?.total_distance_km ?? route?.totalDistanceKm) || 0) <= 3 && places.length > 1) reasons.push("Los lugares están próximos entre sí.");
    if (elements.category.value.trim()) reasons.push(`Encaja con tu preferencia: ${ui.escapeHtml(elements.category.value.trim())}.`);
    if (elements.interest.value.trim()) reasons.push(`Encaja con tu interés: ${ui.escapeHtml(elements.interest.value.trim())}.`);
    if (elements.events.checked) reasons.push("Prioriza lugares con eventos cuando hay datos disponibles.");
    (route?.explanation || []).forEach((reason) => {
      if (!reasons.includes(reason)) reasons.push(reason);
    });
    if (!reasons.length) reasons.push("Combina lugares de Sevilla con una duracion equilibrada.");
    return `
      <h3>Por que te recomendamos esta ruta</h3>
      <ul>${reasons.map((reason) => `<li>${reason}</li>`).join("")}</ul>
    `;
  };

  const missingCoordinatesMessage = (route) => {
    const missing = routePlaces(route).some((place) => {
      const normalized = ui.normalizePlace(place);
      return normalized.lat === null || normalized.lon === null;
    });
    return missing ? "<p class=\"insights\">Algunos lugares no tienen coordenadas y no se han usado para calcular la distancia.</p>" : "";
  };

  const renderRoute = (route) => {
    const places = routePlaces(route);
    if (!places.length) {
      elements.status.textContent =
        route?.message || "No encontramos una ruta con esos filtros. Prueba a ampliar la duración o quitar algún filtro.";
      elements.summary.classList.add("hidden");
      elements.explanation.classList.add("hidden");
      elements.timeline.innerHTML = ui.renderRouteTimeline(route);
      return;
    }

    elements.status.textContent = `${places.length} paradas listas`;
    elements.summary.innerHTML = ui.renderRouteSummary(route);
    elements.summary.classList.remove("hidden");
    elements.explanation.innerHTML = buildExplanation(route) + missingCoordinatesMessage(route);
    if (Array.isArray(route?.warnings) && route.warnings.length) {
      elements.explanation.innerHTML += `<div class="route-warnings">${route.warnings.map((warning) => `<p>${ui.escapeHtml(warning)}</p>`).join("")}</div>`;
    }
    elements.explanation.classList.remove("hidden");
    elements.timeline.innerHTML = ui.renderRouteTimeline(route);
  };

  const generateRoute = async () => {
    elements.status.textContent = "Generando tu ruta...";
    elements.summary.classList.add("hidden");
    elements.explanation.classList.add("hidden");
    elements.timeline.innerHTML = '<li class="loading-state">Generando tu ruta...</li>';

    const filters = readFilters();
    let route = await api.getSmartRoute(filters);

    if (!route && !allPlaces.length) {
      elements.status.textContent = "No se pudieron cargar lugares.";
      elements.timeline.innerHTML =
        '<li class="empty-state">No se pudieron cargar lugares para crear la ruta. Comprueba que el servicio esté iniciado.</li>';
      return;
    }

    if (!route || !routePlaces(route).length) {
      route = estimateRouteFromPlaces();
    } else {
      const selected = savedPlaces();
      if (selected.length) {
        const routeIds = new Set(routePlaces(route).map((place) => ui.normalizePlace(place).id));
        route.places = [...selected.filter((place) => !routeIds.has(place.id)), ...routePlaces(route)].slice(
          0,
          ui.toNumber(elements.maxPlaces.value) || 4
        );
      }
    }

    const budget = ui.toNumber(elements.budget.value);
    if (budget !== null && routePlaces(route).length) {
      let total = 0;
      route.places = routePlaces(route).filter((place) => {
        const normalized = ui.normalizePlace(place);
        total += normalized.free ? 0 : normalized.price || 0;
        return total <= budget;
      });
    }

    renderRoute(route);
  };

  const renderSavedPlaces = () => {
    const saved = savedPlaces();
    if (!saved.length) {
      elements.saved.classList.add("hidden");
      return;
    }
    elements.saved.classList.remove("hidden");
    elements.saved.innerHTML = `
      <h3>Lugares guardados para tu ruta</h3>
      <p class="insights">${saved.map((place) => ui.escapeHtml(place.name)).join(" · ")}</p>
    `;
  };

  const loadOptions = async () => {
    allPlaces = await api.getPlaces();
    if (!allPlaces.length) {
      elements.status.textContent = "No se pudieron cargar lugares.";
    }
    ui.fillDatalist(elements.categoryOptions, ui.uniqueValues(allPlaces, "category"));
    ui.fillDatalist(elements.districtOptions, ui.uniqueValues(allPlaces, "district"));
    renderSavedPlaces();
  };

  const setCulturalCategory = () => {
    const categories = ui.uniqueValues(allPlaces, "category");
    elements.category.value = categories.find((category) => /cultur|museo|monumento|patrimonio/i.test(category)) || "Cultural";
  };

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    generateRoute();
  });

  document.querySelectorAll("[data-route-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-route-mode]").forEach((chip) => chip.classList.remove("is-active"));
      button.classList.add("is-active");
      if (button.dataset.routeMode === "low-cost") {
        elements.free.checked = true;
        elements.budget.value = "10";
      }
      if (button.dataset.routeMode === "cultural") setCulturalCategory();
      if (button.dataset.routeMode === "cultural") elements.interest.value = "Arte y cultura";
      if (button.dataset.routeMode === "quick") elements.maxMinutes.value = "60";
      if (button.dataset.routeMode === "events") elements.events.checked = true;
    });
  });

  elements.clearSaved.addEventListener("click", () => {
    localStorage.removeItem(selectedKey);
    renderSavedPlaces();
  });

  elements.timeline.addEventListener("click", (event) => {
    const button = event.target.closest("[data-route-detail]");
    if (!button) return;
    window.location.href = `./search.html?place=${encodeURIComponent(button.dataset.routeDetail)}`;
  });

  loadOptions();
})();
