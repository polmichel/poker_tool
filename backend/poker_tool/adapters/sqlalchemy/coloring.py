"""SQLAlchemy implementation of the :class:`ColoringStorage` port (Elegant Objects)."""

from ...interfaces.coloring import ColoringCells, ColoringStorage, ColorSlotDict
from . import init_sqlalchemy
from .models import ColoringCellModel, ColorSlotModel, db


class SqlColoring(ColoringStorage):
    """SQLAlchemy implementation of the ColoringStorage port."""

    def __init__(self, app=None) -> None:
        self.db = db
        if app:
            init_sqlalchemy(app)

    def slots_for_user(self, user_id: int) -> list[ColorSlotDict]:
        models = (
            ColorSlotModel.query.filter_by(user_id=user_id).order_by(ColorSlotModel.position, ColorSlotModel.id).all()
        )
        return [m.to_dict() for m in models]

    def save_slots(self, user_id: int, slots: list[ColorSlotDict]) -> list[ColorSlotDict]:
        ColorSlotModel.query.filter_by(user_id=user_id).delete()
        for position, slot in enumerate(slots):
            self.db.session.add(
                ColorSlotModel(
                    user_id=user_id,
                    slot_id=str(slot["id"]),
                    color=str(slot["color"]),
                    label=str(slot.get("label", "")),
                    position=position,
                )
            )
        self.db.session.commit()
        return self.slots_for_user(user_id)

    def cells_for_user(self, user_id: int, range_key: str) -> ColoringCells:
        models = ColoringCellModel.query.filter_by(user_id=user_id, range_key=str(range_key)).all()
        return {m.hand: list(m.slot_ids or []) for m in models}

    def save_cells(self, user_id: int, range_key: str, cells: ColoringCells) -> ColoringCells:
        ColoringCellModel.query.filter_by(user_id=user_id, range_key=str(range_key)).delete()
        for hand, slot_ids in cells.items():
            if not slot_ids:
                continue
            self.db.session.add(
                ColoringCellModel(
                    user_id=user_id,
                    range_key=str(range_key),
                    hand=str(hand),
                    slot_ids=[str(s) for s in slot_ids],
                )
            )
        self.db.session.commit()
        return self.cells_for_user(user_id, range_key)
