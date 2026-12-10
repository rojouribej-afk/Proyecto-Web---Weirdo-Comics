# models/inventario_model.py
from typing import Any
from models.base_model import BaseModel


class InventarioModel(BaseModel):
    @classmethod
    def ajustar_inventario_sp(
        cls,
        id_producto: int,
        id_usuario: int,
        tipo: str,
        cantidad: int,
        motivo: str | None = None,
    ) -> list[dict[str, Any]]:
        return cls.call_procedure(
            "sp_ajustar_inventario",
            [id_producto, id_usuario, tipo, cantidad, motivo or ""],
        )