# models/base_model.py
from math import ceil
from typing import Any
from config.config import Config, get_db_connection


class BaseModel:
    """Capa base de acceso a datos con PyMySQL sin ORM."""

    PAGE_SIZE = Config.PAGE_SIZE  # 50 registros fijos por página

    @staticmethod
    def fetch_all(query: str, params: tuple | list = ()) -> list[dict[str, Any]]:
        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(query, params)
                return list(cursor.fetchall())
        finally:
            conn.close()

    @staticmethod
    def fetch_one(query: str, params: tuple | list = ()) -> dict[str, Any] | None:
        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(query, params)
                return cursor.fetchone()
        finally:
            conn.close()

    @staticmethod
    def execute(query: str, params: tuple | list = ()) -> int:
        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(query, params)
                last_id = cursor.lastrowid or cursor.rowcount
            conn.commit()
            return int(last_id or 0)
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    @classmethod
    def fetch_paginated(
        cls,
        select_sql: str,
        count_sql: str,
        params: tuple | list = (),
        page: int = 1,
    ) -> dict[str, Any]:
        page = max(1, int(page or 1))
        offset = (page - 1) * cls.PAGE_SIZE

        total_row = cls.fetch_one(count_sql, params)
        total = int(total_row["total"]) if total_row and "total" in total_row else 0
        total_pages = max(1, ceil(total / cls.PAGE_SIZE))

        paginated_sql = f"{select_sql} LIMIT %s OFFSET %s"
        items = cls.fetch_all(paginated_sql, [*params, cls.PAGE_SIZE, offset])

        return {
            "items": items,
            "pagination": {
                "page": page,
                "page_size": cls.PAGE_SIZE,
                "total": total,
                "total_pages": total_pages,
            },
        }

    @staticmethod
    def call_procedure(proc_name: str, params: tuple | list = ()) -> list[dict[str, Any]]:
        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                cursor.callproc(proc_name, params)
                results = list(cursor.fetchall() or [])
                while cursor.nextset():
                    extra = cursor.fetchall()
                    if extra:
                        results.extend(extra)
            conn.commit()
            return results
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()