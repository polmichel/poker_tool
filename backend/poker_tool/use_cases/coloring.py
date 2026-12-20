"""
Coloring use cases (Elegant Objects).

Each use case resolves the current authenticated user via ResolveUser and
delegates persistence to the ColoringStorage port, so they stay unit-testable
with in-memory fakes. All of them require an authenticated user: coloring
state is personal and stored per user in the database.
"""

from ..interfaces.coloring import ColoringCells, ColoringStorage, ColorSlotDict
from .errors import UserRequired
from .resolve_user import ResolveUser


def _require_user_id(resolve_user: ResolveUser) -> int:
    """Resolve the current user and return its id, raising UserRequired otherwise."""
    user = resolve_user.resolve_or_raise()
    if user.id is None:
        raise UserRequired()
    return user.id


class GetColorSlots:
    """Return the current user's color slots."""

    def __init__(self, storage: ColoringStorage, resolve_user: ResolveUser) -> None:
        self._storage = storage
        self._resolve_user = resolve_user

    def get(self) -> list[ColorSlotDict]:
        return self._storage.slots_for_user(_require_user_id(self._resolve_user))


class SaveColorSlots:
    """Replace the current user's color slots."""

    def __init__(self, storage: ColoringStorage, resolve_user: ResolveUser) -> None:
        self._storage = storage
        self._resolve_user = resolve_user

    def save(self, slots: list[ColorSlotDict]) -> list[ColorSlotDict]:
        cleaned = [{"id": str(s["id"]), "color": str(s["color"]), "label": str(s.get("label", ""))} for s in slots]
        return self._storage.save_slots(_require_user_id(self._resolve_user), cleaned)


class GetColoringCells:
    """Return the painted cells of one coloring grid for the current user."""

    def __init__(self, storage: ColoringStorage, resolve_user: ResolveUser) -> None:
        self._storage = storage
        self._resolve_user = resolve_user

    def get(self, range_key: str) -> ColoringCells:
        return self._storage.cells_for_user(_require_user_id(self._resolve_user), range_key)


class SaveColoringCells:
    """Replace the painted cells of one coloring grid for the current user."""

    def __init__(self, storage: ColoringStorage, resolve_user: ResolveUser) -> None:
        self._storage = storage
        self._resolve_user = resolve_user

    def save(self, range_key: str, cells: ColoringCells) -> ColoringCells:
        cleaned: ColoringCells = {str(hand): [str(s) for s in slot_ids] for hand, slot_ids in cells.items() if slot_ids}
        return self._storage.save_cells(_require_user_id(self._resolve_user), range_key, cleaned)
