from __future__ import annotations

import math
from typing import Any


DEFAULT_VISIT_TIME = 30


def haversine_distance_km(place_a: dict[str, Any], place_b: dict[str, Any]) -> float:
    lat1 = place_a.get("lat")
    lon1 = place_a.get("lon")
    lat2 = place_b.get("lat")
    lon2 = place_b.get("lon")

    if None in {lat1, lon1, lat2, lon2}:
        return 0.0

    radius_km = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return radius_km * c


def _normalize_candidate(candidate: dict[str, Any]) -> dict[str, Any] | None:
    lat = candidate.get("lat")
    lon = candidate.get("lon")
    if lat is None or lon is None:
        return None

    visit_time = candidate.get("visit_time")
    if not isinstance(visit_time, int) or visit_time <= 0:
        visit_time = DEFAULT_VISIT_TIME

    return {
        "id": candidate.get("id"),
        "name": candidate.get("name"),
        "category": candidate.get("category"),
        "district": candidate.get("district"),
        "free": candidate.get("free"),
        "price": candidate.get("price") or 0,
        "interests": candidate.get("interests") or [],
        "has_events": bool(candidate.get("has_events")),
        "visit_time": visit_time,
        "lat": lat,
        "lon": lon,
    }


def generate_route(
    candidates: list[dict[str, Any]],
    max_minutes: int = 120,
    max_places: int = 4,
    max_budget: float | None = None,
    prefer_events: bool = False,
) -> dict[str, Any]:
    normalized_candidates = [
        normalized
        for normalized in (_normalize_candidate(candidate) for candidate in candidates)
        if normalized is not None
    ]

    if not normalized_candidates:
        return {
            "total_minutes": 0,
            "total_price": 0.0,
            "total_distance_km": 0.0,
            "places": [],
            "message": "No se encontraron lugares con coordenadas para estos filtros.",
        }

    route: list[dict[str, Any]] = []
    total_minutes = 0
    total_distance_km = 0.0
    total_price = 0.0
    remaining = sorted(
        normalized_candidates,
        key=lambda place: (
            0 if prefer_events and place.get("has_events") else 1,
            float(place.get("price") or 0),
            place["visit_time"],
        ),
    )

    first_place = remaining.pop(0)
    first_price = 0.0 if first_place.get("free") else float(first_place.get("price") or 0)
    if first_place["visit_time"] > max_minutes or (max_budget is not None and first_price > max_budget):
        return {
            "total_minutes": 0,
            "total_price": 0.0,
            "total_distance_km": 0.0,
            "places": [],
            "message": "Prueba a ampliar la duración o quitar algún filtro.",
        }

    route.append({**first_place, "distance_from_previous_km": 0.0})
    total_minutes += first_place["visit_time"]
    total_price += first_price

    while remaining and len(route) < max_places:
        last_place = route[-1]
        next_place = min(remaining, key=lambda place: haversine_distance_km(last_place, place))
        remaining = [place for place in remaining if place["id"] != next_place["id"]]

        if total_minutes + next_place["visit_time"] > max_minutes:
            continue

        next_price = 0.0 if next_place.get("free") else float(next_place.get("price") or 0)
        if max_budget is not None and total_price + next_price > max_budget:
            continue

        distance_km = haversine_distance_km(last_place, next_place)
        total_minutes += next_place["visit_time"]
        total_price += next_price
        total_distance_km += distance_km
        route.append(
            {
                **next_place,
                "distance_from_previous_km": round(distance_km, 2),
            }
        )

    message = None
    if not route:
        message = "Prueba a ampliar la duración o quitar algún filtro."
    elif len(route) == 1 and len(normalized_candidates) > 1:
        message = "Prueba a ampliar la duración o quitar algún filtro."

    return {
        "total_minutes": total_minutes,
        "total_price": round(total_price, 2),
        "total_distance_km": round(total_distance_km, 2),
        "places": route,
        "explanation": [
            "Está dentro de tu duración máxima.",
            "Incluye lugares cercanos entre sí.",
            "El coste estimado está dentro de tu presupuesto." if max_budget is not None else "El coste se estima con las tarifas disponibles.",
        ],
        "message": message,
    }
