from __future__ import annotations

import re
from datetime import timedelta
from typing import Annotated, Any

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from repository import Repository, RepositoryQueryError
from route_service import DEFAULT_VISIT_TIME, generate_route, haversine_distance_km


PLACE_ID_PATTERN = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
ISO_DURATION_PATTERN = re.compile(r"^P(?:\d+D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$")

repository = Repository()

app = FastAPI(
    title="Turismo Sevilla",
    description="API para explorar lugares turisticos de Sevilla.",
    version="2.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RepositoryQueryError)
async def repository_query_error_handler(request: Request, error: RepositoryQueryError) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Error interno ejecutando una consulta SPARQL.",
            "query_file": error.filename,
            "path": str(request.url.path),
        },
    )


def sparql_literal(value: str) -> str:
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def build_filter_block(category: str | None, district: str | None, free_only: bool) -> str:
    filters: list[str] = []

    if category:
        literal = sparql_literal(category)
        filters.append(
            """
FILTER(
  CONTAINS(LCASE(STR(?categoryName)), LCASE({literal})) ||
  CONTAINS(LCASE(STRAFTER(STR(?categoryClass), "#")), LCASE({literal}))
)
""".strip().format(literal=literal)
        )

    if district:
        literal = sparql_literal(district)
        filters.append(
            """
FILTER(
  CONTAINS(LCASE(STR(?zoneName)), LCASE({literal})) ||
  CONTAINS(LCASE(STRAFTER(STR(?zone), "#")), LCASE({literal}))
)
""".strip().format(literal=literal)
        )

    if free_only:
        filters.append("FILTER(?freeValue = true)")

    return "\n  ".join(filters) if filters else "# Sin filtros"


def place_value(place_id: str) -> str:
    if not PLACE_ID_PATTERN.match(place_id):
        raise HTTPException(status_code=400, detail="Identificador de lugar no valido.")
    return f":{place_id}"


def parse_visit_time(value: Any, duration_value: Any = None) -> int | None:
    if isinstance(value, bool):
        return int(value)
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(round(value))
    if isinstance(value, timedelta):
        return int(value.total_seconds() // 60)

    for candidate in (value, duration_value):
        if candidate is None:
            continue
        text = str(candidate).strip()
        if not text:
            continue
        if text.isdigit():
            return int(text)
        match = ISO_DURATION_PATTERN.match(text)
        if match:
            hours = int(match.group(1) or 0)
            minutes = int(match.group(2) or 0)
            seconds = int(match.group(3) or 0)
            return (hours * 60) + minutes + (1 if seconds >= 30 else 0)
    return None


def split_values(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item) for item in value if item]
    return [item for item in str(value).split("|") if item]


def normalize_place(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": repository.extract_id(row.get("place")),
        "name": repository.as_string(row.get("name")),
        "category": repository.as_string(row.get("category")),
        "district": repository.as_string(row.get("district")),
        "free": repository.as_bool(row.get("free")),
        "price": repository.as_float(row.get("price")),
        "visit_time": parse_visit_time(row.get("visit_time"), row.get("visit_duration_iso")),
        "lat": repository.as_float(row.get("lat")),
        "lon": repository.as_float(row.get("lon")),
        "interests": split_values(row.get("interests")),
        "has_events": repository.as_bool(row.get("has_events")) or False,
    }


def normalize_detail(row: dict[str, Any]) -> dict[str, Any]:
    return {
        **normalize_place(row),
        "address": repository.as_string(row.get("address")),
        "url": repository.as_string(row.get("url")),
    }


def normalize_tariff(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": repository.extract_id(row.get("tariff")),
        "collective": repository.as_string(row.get("collective")),
        "amount": repository.as_float(row.get("amount")),
        "free": repository.as_bool(row.get("free")) or repository.as_float(row.get("amount")) == 0,
        "condition": repository.as_string(row.get("condition")),
    }


def normalize_hour(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "label": repository.as_string(row.get("label")),
        "opening": repository.as_string(row.get("opening")),
        "closing": repository.as_string(row.get("closing")),
        "unavailable": repository.as_bool(row.get("unavailable")) or False,
        "notes": repository.as_string(row.get("notes")),
    }


def normalize_event(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": repository.extract_id(row.get("event")),
        "name": repository.as_string(row.get("name")),
        "type": repository.as_string(row.get("type")),
        "month_start": repository.as_int(row.get("month_start")),
        "month_end": repository.as_int(row.get("month_end")),
        "date_start": repository.as_string(row.get("date_start")),
        "date_end": repository.as_string(row.get("date_end")),
        "url": repository.as_string(row.get("url")),
    }


def normalize_related(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": repository.extract_id(row.get("place")),
        "name": repository.as_string(row.get("name")),
        "category": repository.as_string(row.get("category")),
        "district": repository.as_string(row.get("district")),
        "lat": repository.as_float(row.get("lat")),
        "lon": repository.as_float(row.get("lon")),
        "price": repository.as_float(row.get("price")),
        "free": repository.as_bool(row.get("free")),
    }


def matches_text_query(place: dict[str, Any], text_query: str | None) -> bool:
    if not text_query:
        return True
    searchable = " ".join(
        [
            str(place.get("name") or ""),
            str(place.get("category") or ""),
            str(place.get("district") or ""),
            " ".join(place.get("interests") or []),
        ]
    ).casefold()
    return text_query.casefold() in searchable


def matches_interest(place: dict[str, Any], interest: str | None) -> bool:
    if not interest:
        return True
    text = " ".join(place.get("interests") or []).casefold()
    return interest.casefold() in text or interest.casefold() in str(place.get("category") or "").casefold()


def get_all_places() -> list[dict[str, Any]]:
    return [normalize_place(row) for row in repository.query_file("lugares.rq")]


def get_events_for_place(place_id: str) -> list[dict[str, Any]]:
    rows = repository.query_file("place_events_in_zone.rq", {"PLACE_VALUE": place_value(place_id)})
    return [normalize_event(row) for row in rows]


def get_nearby_for_place(place_id: str, limit: int = 3) -> list[dict[str, Any]]:
    explicit = [
        normalize_related(row)
        for row in repository.query_file("place_nearby.rq", {"PLACE_VALUE": place_value(place_id)})
    ]
    detail = get_place_base_detail(place_id)

    for place in explicit:
        if detail.get("lat") is not None and detail.get("lon") is not None and place.get("lat") is not None and place.get("lon") is not None:
            place["distance_km"] = round(haversine_distance_km(detail, place), 2)

    if len(explicit) >= limit:
        return explicit[:limit]

    seen = {place.get("id") for place in explicit}
    computed = []
    for candidate in get_all_places():
        if candidate.get("id") == place_id or candidate.get("id") in seen:
            continue
        if None in {detail.get("lat"), detail.get("lon"), candidate.get("lat"), candidate.get("lon")}:
            continue
        distance = haversine_distance_km(detail, candidate)
        computed.append({**candidate, "distance_km": round(distance, 2)})

    computed.sort(key=lambda place: place["distance_km"])
    return [*explicit, *computed][:limit]


def get_recommendations_for_place(place_id: str, limit: int = 3) -> list[dict[str, Any]]:
    rows = repository.query_file("place_recommendations.rq", {"PLACE_VALUE": place_value(place_id)})
    recommendations = [normalize_related(row) for row in rows]
    if len(recommendations) >= limit:
        return recommendations[:limit]

    detail = get_place_base_detail(place_id)
    seen = {place.get("id") for place in recommendations}
    fallback = []
    detail_interests = set(detail.get("interests") or [])
    for candidate in get_all_places():
        if candidate.get("id") == place_id or candidate.get("id") in seen:
            continue
        score = 0
        if detail_interests.intersection(candidate.get("interests") or []):
            score += 3
        if candidate.get("category") == detail.get("category"):
            score += 2
        if candidate.get("district") == detail.get("district"):
            score += 1
        if score:
            fallback.append((score, candidate))
    fallback.sort(key=lambda item: item[0], reverse=True)
    return [*recommendations, *[item[1] for item in fallback]][:limit]


def get_place_base_detail(place_id: str) -> dict[str, Any]:
    rows = repository.query_file("place_detail_enriched.rq", {"PLACE_VALUE": place_value(place_id)})
    if not rows:
        raise HTTPException(status_code=404, detail="Lugar no encontrado.")
    return normalize_detail(rows[0])


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def list_places_data(
    q: str | None = None,
    search: str | None = None,
    category: str | None = None,
    district: str | None = None,
    free: bool | None = None,
) -> list[dict[str, Any]]:
    text_query = q or search
    if category or district or free is True:
        rows = repository.query_file("filtros.rq", {"FILTERS": build_filter_block(category, district, free is True)})
    else:
        rows = repository.query_file("lugares.rq")
    places = [normalize_place(row) for row in rows]
    return [place for place in places if matches_text_query(place, text_query)]


@app.get("/places")
def list_places(
    q: Annotated[str | None, Query()] = None,
    search: Annotated[str | None, Query()] = None,
    category: Annotated[str | None, Query()] = None,
    district: Annotated[str | None, Query()] = None,
    free: Annotated[bool | None, Query()] = None,
) -> list[dict[str, Any]]:
    return list_places_data(q=q, search=search, category=category, district=district, free=free)


@app.get("/places/{place_id}")
def get_place_detail(place_id: str) -> dict[str, Any]:
    detail = get_place_base_detail(place_id)
    detail["tariffs"] = [normalize_tariff(row) for row in repository.query_file("place_tariffs.rq", {"PLACE_VALUE": place_value(place_id)})]
    detail["opening_hours"] = [normalize_hour(row) for row in repository.query_file("place_hours.rq", {"PLACE_VALUE": place_value(place_id)})]
    detail["events_in_zone"] = get_events_for_place(place_id)
    detail["nearby"] = get_nearby_for_place(place_id)
    detail["recommendations"] = get_recommendations_for_place(place_id)
    return detail


@app.get("/places/{place_id}/nearby")
def get_nearby_places(place_id: str) -> list[dict[str, Any]]:
    return get_nearby_for_place(place_id)


@app.get("/places/{place_id}/recommendations")
def get_recommendations(place_id: str) -> list[dict[str, Any]]:
    return get_recommendations_for_place(place_id)


@app.get("/places/{place_id}/events")
def get_place_events(place_id: str) -> list[dict[str, Any]]:
    return get_events_for_place(place_id)


@app.get("/filters")
def get_filters() -> dict[str, list[str]]:
    result: dict[str, set[str]] = {
        "categories": set(),
        "districts": set(),
        "interests": set(),
        "visitor_types": set(),
    }
    for row in repository.query_file("filters.rq"):
        kind = repository.as_string(row.get("kind"))
        value = repository.as_string(row.get("value"))
        if kind in result and value:
            result[kind].add(value)
    return {key: sorted(values) for key, values in result.items()}


@app.get("/insights")
def get_insights() -> dict[str, Any]:
    places = get_all_places()
    prices = [place["price"] for place in places if place.get("price") is not None]
    times = [place["visit_time"] for place in places if place.get("visit_time") is not None]
    zones: dict[str, int] = {}
    for place in places:
        district = place.get("district")
        if district:
            zones[district] = zones.get(district, 0) + 1
    return {
        "total_places": len(places),
        "total_free": sum(1 for place in places if place.get("free")),
        "average_price": round(sum(prices) / len(prices), 2) if prices else None,
        "average_time": round(sum(times) / len(times)) if times else None,
        "top_zones": sorted(zones.items(), key=lambda item: item[1], reverse=True)[:5],
    }


def get_route_data(
    category: str | None = None,
    district: str | None = None,
    interest: str | None = None,
    free: bool | None = None,
    max_budget: float | None = None,
    max_minutes: int = 120,
    max_places: int = 4,
    visitor_type: str | None = None,
    prefer_events: bool | None = None,
) -> dict[str, Any]:
    rows = repository.query_file(
        "route_candidates_enriched.rq",
        {"FILTERS": build_filter_block(category, district, free is True)},
    )
    candidates = [normalize_place(row) for row in rows]
    candidates = [place for place in candidates if matches_interest(place, interest)]
    if prefer_events:
        candidates.sort(key=lambda place: 0 if place.get("has_events") else 1)

    if not candidates:
        return {
            "total_minutes": 0,
            "total_price": 0.0,
            "total_distance_km": 0.0,
            "places": [],
            "explanation": [],
            "warnings": ["Prueba a ampliar los filtros para encontrar mas lugares."],
            "message": "Prueba a ampliar la duracion o quitar algun filtro.",
        }

    route_payload = generate_route(
        candidates,
        max_minutes=max_minutes,
        max_places=max_places,
        max_budget=max_budget,
        prefer_events=prefer_events is True,
    )
    missing_coordinates = sum(1 for place in candidates if place.get("lat") is None or place.get("lon") is None)

    warnings = []
    if missing_coordinates:
        warnings.append("Algunos lugares no tienen coordenadas y no se han usado para calcular distancia.")
    if visitor_type:
        warnings.append("El tipo de visitante queda preparado; el coste usa la tarifa general cuando no hay una tarifa especifica.")

    return {
        "total_minutes": route_payload["total_minutes"],
        "total_price": route_payload.get("total_price", 0.0),
        "total_distance_km": route_payload["total_distance_km"],
        "places": route_payload["places"],
        "explanation": route_payload.get("explanation", []),
        "warnings": warnings,
        "message": route_payload.get("message"),
    }


@app.get("/route")
def get_route(
    category: Annotated[str | None, Query()] = None,
    district: Annotated[str | None, Query()] = None,
    interest: Annotated[str | None, Query()] = None,
    free: Annotated[bool | None, Query()] = None,
    max_budget: Annotated[float | None, Query(ge=0)] = None,
    max_minutes: Annotated[int, Query(ge=30, le=600)] = 120,
    max_places: Annotated[int, Query(ge=1, le=12)] = 4,
    visitor_type: Annotated[str | None, Query()] = None,
    prefer_events: Annotated[bool | None, Query()] = None,
) -> dict[str, Any]:
    return get_route_data(
        category=category,
        district=district,
        interest=interest,
        free=free,
        max_budget=max_budget,
        max_minutes=max_minutes,
        max_places=max_places,
        visitor_type=visitor_type,
        prefer_events=prefer_events,
    )
