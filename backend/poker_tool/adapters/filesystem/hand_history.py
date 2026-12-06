"""
Local filesystem adapter for Winamax hand histories (Elegant Objects).

Reads every ``*.txt`` file of the configured hand history directory (the
folder where the Winamax client stores hand histories on the local
machine). A missing or unreadable directory simply yields no histories.
"""

from pathlib import Path

from ...interfaces.hand_history_source import HandHistorySource


class LocalDirectoryHandHistory(HandHistorySource):
    """HandHistorySource backed by a local directory of .txt files."""

    def __init__(self, directory: str | Path) -> None:
        self._directory = Path(directory)

    def hand_histories(self) -> list[str]:
        """Return the raw text of every .txt file, sorted by file name."""
        if not self._directory.is_dir():
            return []
        texts: list[str] = []
        for file in sorted(self._directory.glob("*.txt")):
            if file.is_file():
                texts.append(file.read_text(encoding="utf-8", errors="replace"))
        return texts
