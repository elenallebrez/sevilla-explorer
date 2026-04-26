(function () {
  const API_CANDIDATES = [
    window.SEVILLA_API_BASE_URL,
    "http://127.0.0.1:8000",
    "http://localhost:8000",
  ].filter(Boolean);

  let activeApiBaseUrl = API_CANDIDATES[0];
  let lastError = null;

  const buildQueryString = (filters = {}) => {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;
      params.set(key, value);
    });

    const query = params.toString();
    return query ? `?${query}` : "";
  };

  const readShortBody = async (response) => {
    const text = await response.text();
    return text.length > 500 ? `${text.slice(0, 500)}...` : text;
  };

  const logApiError = (error) => {
    lastError = error;
    console.warn("Error al llamar a la API de Sevilla", error);
  };

  const requestJson = async (path) => {
    for (const baseUrl of [activeApiBaseUrl, ...API_CANDIDATES.filter((url) => url !== activeApiBaseUrl)]) {
      try {
        const response = await fetch(`${baseUrl}${path}`);
        activeApiBaseUrl = baseUrl;
        if (!response.ok) {
          logApiError({
            type: "http",
            baseUrl,
            path,
            status: response.status,
            statusText: response.statusText,
            body: await readShortBody(response),
          });
          return null;
        }
        activeApiBaseUrl = baseUrl;
        return await response.json();
      } catch (error) {
        logApiError({
          type: "network",
          baseUrl,
          path,
          message: error.message,
        });
      }
    }
    return null;
  };

  const normalizeList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.places)) return payload.places;
    if (Array.isArray(payload?.results)) return payload.results;
    if (Array.isArray(payload?.items)) return payload.items;
    return [];
  };

  const getPlaces = async (filters = {}) => {
    const payload = await requestJson(`/places${buildQueryString(filters)}`);
    return normalizeList(payload);
  };

  const getPlaceDetail = async (id) => {
    if (!id) return null;
    return requestJson(`/places/${encodeURIComponent(id)}`);
  };

  const getRoute = async (filters = {}) => {
    return requestJson(`/route${buildQueryString(filters)}`);
  };

  const getSmartRoute = async (filters = {}) => getRoute(filters);

  const getNearbyPlaces = async (id) => {
    if (!id) return [];
    const payload = await requestJson(`/places/${encodeURIComponent(id)}/nearby`);
    return normalizeList(payload);
  };

  const getRecommendations = async (id) => {
    if (!id) return [];
    const payload = await requestJson(`/places/${encodeURIComponent(id)}/recommendations`);
    return normalizeList(payload);
  };

  const getPlaceEvents = async (id) => {
    if (!id) return [];
    const payload = await requestJson(`/places/${encodeURIComponent(id)}/events`);
    return normalizeList(payload);
  };

  const getFilters = async () => {
    return (await requestJson("/filters")) || {};
  };

  window.sevillaApi = {
    get API_BASE_URL() {
      return activeApiBaseUrl;
    },
    get lastError() {
      return lastError;
    },
    getPlaces,
    getPlaceDetail,
    getRoute,
    getSmartRoute,
    getNearbyPlaces,
    getRecommendations,
    getPlaceEvents,
    getFilters,
  };
})();
