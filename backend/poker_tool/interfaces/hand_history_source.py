"""
Hand history source port (Elegant Objects).

A single-responsibility port for reading raw Winamax hand history texts.
Parsing the texts into domain objects is NOT this port's job.
"""

from abc import ABC, abstractmethod


class HandHistorySource(ABC):
    """Abstract port for raw hand history texts."""

    @abstractmethod
    def hand_histories(self) -> list[str]:
        """Return the raw text of every available hand history."""
