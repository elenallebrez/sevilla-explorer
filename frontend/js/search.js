(function () {
  const api = window.sevillaApi;
  const ui = window.sevillaUi;
  const selectedKey = "sevilla.selectedPlaces";

  const elements = {
    form: document.querySelector("#search-form"),
    name: document.querySelector("#search-name"),
    category: document.querySelector("#search-category"),
    district: document.querySelector("#search-district"),
    interest: document.querySelector("#search-interest"),
    maxTime: document.querySelector("#search-max-time"),
    free: document.querySelector("#search-free"),
    events: document.querySelector("#search-events"),
    clear: document.querySelector("#clear-filters"),
    categoryOptions: document.querySelector("#category-options"),
    districtOptions: document.querySelector("#district-options"),
    interestOptions: document.querySelector("#interest-options"),
    grid: document.querySelector("#places-grid"),
    insights: document.querySelector("#insights"),
    modal: document.querySelector("#detail-modal"),
    detail: document.querySelector("#detail-content"),
    toast: document.querySelector("#toast"),
  };

  let allPlaces = [];
  let currentPlaces = [];
  let activeMode = "";

  const filters = () => ({
    q: elements.name.value.trim(),
    category: elements.category.value.trim(),
    district: elements.district.value.trim(),
    free: elements.free.checked ? "true" : "",
  });

  const applyLocalFilters = (places) => {
    const maxTime = ui.toNumber(elements.maxTime.value);
    const interest = elements.interest.value.trim().toLowerCase();
    return places.filter((place) => {
      const normalized = ui.normalizePlace(place);
      const matchesTime = maxTime === null || normalized.visitTime === null || normalized.visitTime <= maxTime;
      const matchesInterest =
        !interest ||
        normalized.interests.some((item) => item.toLowerCase().includes(interest)) ||
        normalized.category.toLowerCase().includes(interest);
      const matchesEvents = !elements.events.checked || normalized.hasEvents;
      return matchesTime && matchesInterest && matchesEvents;
    });
  };

  const showToast = (message) => {
    elements.toast.textContent = message;
    elements.toast.classList.remove("hidden");
    window.setTimeout(() => elements.toast.classList.add("hidden"), 2800);
  };

  const apiErrorMessage = () => {
    const error = api.lastError;
    if (!error) return "No se pudo cargar la informacion. Comprueba que el servicio este iniciado.";
    if (error.type === "network") return "No se pudo conectar con el backend. Revisa que este iniciado y sin bloqueo CORS.";
    if (error.status === 404) return "No se encontro el recurso solicitado en el backend.";
    if (error.status >= 500) return "El backend ha devuelto un error interno. Revisa la consola del servidor.";
    return `El backend respondio con estado ${error.status}.`;
  };

  const haversineKm = (a, b) => {
    const first = ui.normalizePlace(a);
    const second = ui.normalizePlace(b);
    if ([first.lat, first.lon, second.lat, second.lon].some((value) => value === null)) return null;
    const radius = 6371;
    const dLat = ((second.lat - first.lat) * Math.PI) / 180;
    const dLon = ((second.lon - first.lon) * Math.PI) / 180;
    const lat1 = (first.lat * Math.PI) / 180;
    const lat2 = (second.lat * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return radius * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  };

  const localRecommendations = (place) => {
    const normalized = ui.normalizePlace(place);
    return allPlaces
      .map(ui.normalizePlace)
      .filter((candidate) => candidate.id !== normalized.id)
      .map((candidate) => {
        let score = 0;
        if (candidate.interests.some((interest) => normalized.interests.includes(interest))) score += 3;
        if (candidate.category === normalized.category) score += 2;
        if (candidate.district === normalized.district) score += 1;
        return { ...candidate, score };
      })
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  };

  const localNearby = (place) => {
    const normalized = ui.normalizePlace(place);
    if (normalized.lat === null || normalized.lon === null) return [];
    return allPlaces
      .map((candidate) => ({ ...ui.normalizePlace(candidate), distance_km: haversineKm(normalized, candidate) }))
      .filter((candidate) => candidate.id !== normalized.id && candidate.distance_km !== null)
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 3);
  };

  const openModal = async (place) => {
    const basePlace = ui.normalizePlace(place);
    elements.modal.classList.remove("hidden");
    elements.modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    ui.renderLoading(elements.detail, "Cargando detalle del lugar...");

    const detail = await api.getPlaceDetail(basePlace.id);
    if (!detail) {
      ui.renderEmptyState(elements.detail, apiErrorMessage());
      return;
    }

    const fullPlace = ui.normalizePlace({ ...basePlace, ...(detail || {}) });
    const [nearbyFromService, recommendationsFromService] = await Promise.all([
      detail?.nearby?.length ? Promise.resolve([]) : api.getNearbyPlaces(basePlace.id),
      detail?.recommendations?.length ? Promise.resolve([]) : api.getRecommendations(basePlace.id),
    ]);
    const recommendations = detail?.recommendations?.length
      ? detail.recommendations
      : recommendationsFromService.length
        ? recommendationsFromService
        : localRecommendations(fullPlace);
    const nearby = detail?.nearby?.length ? detail.nearby : nearbyFromService.length ? nearbyFromService : localNearby(fullPlace);
    elements.detail.innerHTML = ui.renderPlaceModal(fullPlace, { recommendations, nearby });

    elements.detail.querySelector("[data-add-route]")?.addEventListener("click", () => {
      const saved = JSON.parse(localStorage.getItem(selectedKey) || "[]");
      const withoutDuplicate = saved.filter((savedPlace) => ui.normalizePlace(savedPlace).id !== fullPlace.id);
      localStorage.setItem(selectedKey, JSON.stringify([...withoutDuplicate, fullPlace]));
      showToast("Lugar añadido a tu ruta");
    });

    elements.detail.querySelectorAll("[data-mini-detail]").forEach((button) => {
      button.addEventListener("click", () => {
        const match = allPlaces.find((candidate) => ui.normalizePlace(candidate).id === button.dataset.miniDetail);
        if (match) openModal(match);
      });
    });
  };

  const closeModal = () => {
    elements.modal.classList.add("hidden");
    elements.modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  };

  const render = (places) => {
    currentPlaces = applyLocalFilters(places);
    if (activeMode === "first-time") {
      const highlights = /giralda|catedral|alcazar|alcázar|plaza de espana|plaza de españa|archivo de indias|triana|guadalquivir/i;
      currentPlaces = [...currentPlaces].sort((a, b) => {
        const aScore = highlights.test(ui.normalizePlace(a).name) ? 0 : 1;
        const bScore = highlights.test(ui.normalizePlace(b).name) ? 0 : 1;
        return aScore - bScore;
      });
    }
    if (activeMode === "low-cost") {
      currentPlaces = [...currentPlaces].sort((a, b) => (ui.normalizePlace(a).price || 0) - (ui.normalizePlace(b).price || 0));
    }
    elements.insights.textContent = ui.renderInsights(currentPlaces);
    ui.renderPlaceCards(currentPlaces, elements.grid, openModal);
  };

  const loadPlaces = async () => {
    ui.renderLoading(elements.grid, "Cargando lugares...");
    const places = await api.getPlaces(filters());
    if (!places.length && !allPlaces.length) {
      elements.insights.textContent = "No se pudieron cargar lugares.";
      ui.renderEmptyState(elements.grid, apiErrorMessage());
      return;
    }
    allPlaces = places.length ? places : allPlaces;
    render(places.length ? places : allPlaces);
  };

  const loadInitialData = async () => {
    ui.renderLoading(elements.grid, "Cargando lugares...");
    allPlaces = await api.getPlaces();
    if (!allPlaces.length) {
      elements.insights.textContent = "No se pudieron cargar lugares.";
      ui.renderEmptyState(elements.grid, apiErrorMessage());
      return;
    }
    ui.fillDatalist(elements.categoryOptions, ui.uniqueValues(allPlaces, "category"));
    ui.fillDatalist(elements.districtOptions, ui.uniqueValues(allPlaces, "district"));
    ui.fillDatalist(elements.interestOptions, [...new Set(allPlaces.flatMap((place) => ui.normalizePlace(place).interests))].sort((a, b) => a.localeCompare(b, "es")));
    const params = new URLSearchParams(window.location.search);
    const requestedPlace = params.get("place");
    render(allPlaces);
    if (requestedPlace) {
      const match = allPlaces.find((place) => ui.normalizePlace(place).id === requestedPlace);
      if (match) openModal(match);
    }
  };

  const setCulturalCategory = () => {
    const categories = ui.uniqueValues(allPlaces, "category");
    elements.category.value = categories.find((category) => /cultur|museo|monumento|patrimonio/i.test(category)) || "";
    elements.interest.value = "Arte y cultura";
  };

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    loadPlaces();
  });

  elements.clear.addEventListener("click", () => {
    elements.form.reset();
    activeMode = "";
    document.querySelectorAll("[data-mode]").forEach((chip) => chip.classList.remove("is-active"));
    render(allPlaces);
  });

  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      elements.form.reset();
      activeMode = button.dataset.mode;
      document.querySelectorAll("[data-mode]").forEach((chip) => chip.classList.remove("is-active"));
      button.classList.add("is-active");
      if (button.dataset.mode === "low-cost") elements.free.checked = true;
      if (button.dataset.mode === "cultural") setCulturalCategory();
      if (button.dataset.mode === "short-walk") elements.maxTime.value = "60";
      if (button.dataset.mode === "events") elements.events.checked = true;
      loadPlaces();
    });
  });

  elements.modal.addEventListener("click", (event) => {
    if (event.target.matches("[data-close-modal]")) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements.modal.classList.contains("hidden")) closeModal();
  });

  loadInitialData();
})();
