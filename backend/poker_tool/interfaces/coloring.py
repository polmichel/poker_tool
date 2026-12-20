"""
Coloring storage port (Elegant Objects).

Single-responsibility port for persisting the user's coloring state
server-side: the shared color slots (palette) and the painted cells of each
coloring grid (per range key).
"""

from abc import ABC, abstractmethod

# A color slot as exchanged with the frontend: {"id": str, "color": str, "label": str}
ColorSlotDict = dict
# Painted cells: hand notation -> list of slot ids, e.g. {"AA": ["c1"]}
ColoringCells = dict[str, list[str]]


class ColoringStorage(ABC):
    """Abstract port for coloring persistence (slots + cells)."""

    @abstractmethod
    def slots_for_user(self, user_id: int) -> list[ColorSlotDict]:
        """Return the user's color slots, ordered by position."""

    @abstractmethod
    def save_slots(self, user_id: int, slots: list[ColorSlotDict]) -> list[ColorSlotDict]:
        """Replace the user's color slots; return the stored slots."""

    @abstractmethod
    def cells_for_user(self, user_id: int, range_key: str) -> ColoringCells:
        """Return the painted cells of one coloring grid (hand -> slot ids)."""

    @abstractmethod
    def save_cells(self, user_id: int, range_key: str, cells: ColoringCells) -> ColoringCells:
        """Replace the painted cells of one coloring grid; return the stored cells."""
