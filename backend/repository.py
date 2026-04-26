from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from rdflib import Graph, Literal


DEFAULT_NAMESPACE = "http://example.org/turismo#"
logger = logging.getLogger(__name__)


class RepositoryQueryError(RuntimeError):
    def __init__(self, filename: str, sparql: str, cause: Exception) -> None:
        super().__init__(f"Error ejecutando consulta SPARQL {filename}: {cause}")
        self.filename = filename
        self.sparql = sparql
        self.cause = cause


class Repository:
    def __init__(self, data_path: Path | None = None, query_dir: Path | None = None) -> None:
        backend_dir = Path(__file__).resolve().parent
        project_dir = backend_dir.parent

        final_data_path = project_dir / "data" / "turismoSevilla_final.ttl"
        self.data_path = data_path or (final_data_path if final_data_path.exists() else project_dir / "data" / "turismoSevilla.ttl")
        self.query_dir = query_dir or backend_dir / "queries"
        self.graph = Graph()
        self.graph.parse(self.data_path, format="turtle")
        self.namespace = self._detect_namespace()

    def _detect_namespace(self) -> str:
        for _, namespace in self.graph.namespaces():
            namespace_text = str(namespace)
            if "turismosevilla" in namespace_text.lower():
                return namespace_text

        for prefix, namespace in self.graph.namespaces():
            if prefix in {"", None, "base"}:
                return str(namespace)

        return DEFAULT_NAMESPACE

    def load_query(self, filename: str, replacements: dict[str, str] | None = None) -> str:
        query_path = self.query_dir / filename
        sparql = query_path.read_text(encoding="utf-8")
        sparql = sparql.replace(DEFAULT_NAMESPACE, self.namespace)

        for key, value in (replacements or {}).items():
            sparql = sparql.replace(f"{{{{{key}}}}}", value)

        return sparql

    def query(self, sparql: str) -> list[dict[str, Any]]:
        return self._execute_query(sparql, "<inline>")

    def _execute_query(self, sparql: str, filename: str) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []

        try:
            for row in self.graph.query(sparql):
                item: dict[str, Any] = {}
                for column, value in row.asdict().items():
                    item[str(column)] = self._node_to_python(value)
                rows.append(item)
        except Exception as error:
            logger.exception("Fallo SPARQL en %s\n%s", filename, sparql)
            raise RepositoryQueryError(filename, sparql, error) from error

        return rows

    def query_file(self, filename: str, replacements: dict[str, str] | None = None) -> list[dict[str, Any]]:
        replacement_items = tuple(sorted((replacements or {}).items()))
        return self._query_file_cached(filename, replacement_items)

    @lru_cache(maxsize=128)
    def _query_file_cached(self, filename: str, replacement_items: tuple[tuple[str, str], ...]) -> list[dict[str, Any]]:
        sparql = self.load_query(filename, dict(replacement_items))
        return self._execute_query(sparql, filename)

    def triple_count(self) -> int:
        return len(self.graph)

    @staticmethod
    def extract_id(value: Any) -> str | None:
        if value is None:
            return None

        text = str(value)
        if "#" in text:
            return text.rsplit("#", 1)[-1]

        parsed = urlparse(text)
        path = parsed.path.rstrip("/")
        return path.rsplit("/", 1)[-1] if path else text

    @staticmethod
    def as_string(value: Any) -> str | None:
        if value is None:
            return None

        text = str(value).strip()
        return text or None

    @staticmethod
    def as_float(value: Any) -> float | None:
        if value is None:
            return None

        try:
            return float(value)
        except (TypeError, ValueError):
            return None

    @staticmethod
    def as_int(value: Any) -> int | None:
        if value is None:
            return None

        if isinstance(value, bool):
            return int(value)

        try:
            return int(float(value))
        except (TypeError, ValueError):
            return None

    @staticmethod
    def as_bool(value: Any) -> bool | None:
        if value is None:
            return None

        if isinstance(value, bool):
            return value

        text = str(value).strip().lower()
        if text in {"true", "1", "yes", "si", "sí"}:
            return True
        if text in {"false", "0", "no"}:
            return False
        return None

    @staticmethod
    def _node_to_python(value: Any) -> Any:
        if value is None:
            return None

        if isinstance(value, Literal) and value.datatype and str(value.datatype).endswith("duration"):
            return str(value)

        if hasattr(value, "toPython"):
            return value.toPython()

        return str(value)
