"""
Main application composer (Elegant Objects).

This is the composition root: it constructs every object and wires its
dependencies. Nothing else in the codebase reads the environment or decides
which concrete adapter or use case to use.
"""

from flask import Flask
from flask_cors import CORS

from .adapters.equity import (
    MonteCarloEquityCalculator,
    NoTableEquityCalculator,
    TableEquityCalculator,
)
from .adapters.filesystem.hand_history import LocalDirectoryHandHistory
from .adapters.jwt.auth import JwtAuth
from .adapters.sqlalchemy.coloring import SqlColoring
from .adapters.sqlalchemy.ranges import SqlRanges
from .adapters.sqlalchemy.training_sessions import SqlTrainingSessions
from .adapters.sqlalchemy.users import SqlUsers
from .adapters.treys.evaluator import TreysEvaluator
from .config import Config
from .infrastructure.web.flask_app import FlaskApp
from .interfaces.equity_calculator import EquityCalculator
from .objects.equity_table import EquityTable
from .use_cases.aggregate_equity import AggregateEquity
from .use_cases.answer_question import AnswerQuestion
from .use_cases.coloring import GetColoringCells, GetColorSlots, SaveColoringCells, SaveColorSlots
from .use_cases.create_range import CreateRange
from .use_cases.current_user import CurrentUser
from .use_cases.delete_range import DeleteRange
from .use_cases.end_training_session import EndTrainingSession
from .use_cases.get_all_ranges import GetAllRanges
from .use_cases.get_range_by_id import GetRangeById
from .use_cases.get_ranges_by_user import GetRangesByUser
from .use_cases.global_stats import GlobalStats
from .use_cases.login_user import LoginUser
from .use_cases.player_tracking import PlayerTracking
from .use_cases.register_user import RegisterUser
from .use_cases.resolve_user import ResolveUser
from .use_cases.simulate_equity import SimulateEquity
from .use_cases.start_training_session import StartTrainingSession
from .use_cases.update_range import UpdateRange
from .use_cases.user_stats import UserStats


class PokerTool:
    """Main application composer."""

    def __init__(self, config: Config | None = None) -> None:
        """Compose the application from its dependencies."""
        self.config = config if config is not None else Config()

        # Create Flask app
        self.app = Flask(__name__)

        # Configure Flask from the injected Config
        self._configure_flask()

        # Create adapters (concrete implementations of the ports)
        self.users = SqlUsers(self.app)
        self.ranges = SqlRanges(self.app)
        self.sessions = SqlTrainingSessions(self.app)
        self.coloring = SqlColoring(self.app)
        self.auth = JwtAuth(self.app, self.config)
        self.hand_history = LocalDirectoryHandHistory(self.config.winamax_hand_history_dir)

        # Create use cases (each receives its dependencies via constructor)
        self.resolve_user = ResolveUser(self.users, self.auth)
        self.register_user = RegisterUser(self.users, self.auth)
        self.login_user = LoginUser(self.users, self.auth)
        self.current_user = CurrentUser(self.users, self.auth)
        self.create_range = CreateRange(self.ranges, self.resolve_user)
        self.update_range = UpdateRange(self.ranges)
        self.get_all_ranges = GetAllRanges(self.ranges)
        self.get_range_by_id = GetRangeById(self.ranges)
        self.get_ranges_by_user = GetRangesByUser(self.ranges)
        self.delete_range = DeleteRange(self.ranges)
        self.start_training = StartTrainingSession(
            self.ranges,
            self.sessions,
            self.resolve_user,
        )
        self.answer_question = AnswerQuestion(self.sessions)
        self.end_training = EndTrainingSession(self.sessions)
        self.global_stats = GlobalStats(self.ranges, self.users, self.sessions)
        self.user_stats = UserStats(self.users, self.ranges, self.sessions)
        self.player_tracking = PlayerTracking(self.hand_history)
        self.get_color_slots = GetColorSlots(self.coloring, self.resolve_user)
        self.save_color_slots = SaveColorSlots(self.coloring, self.resolve_user)
        self.get_coloring_cells = GetColoringCells(self.coloring, self.resolve_user)
        self.save_coloring_cells = SaveColoringCells(self.coloring, self.resolve_user)
        self.simulate_equity = SimulateEquity(TreysEvaluator())
        # Equity strategy: the exact pre-computed table is the default. A plain
        # "Simulate" (no iterations) returns the instant, reproducible exact
        # result; if the table is incomplete the endpoint returns 409 listing
        # the missing opponent hands so the frontend can prompt the user to run
        # a Monte-Carlo simulation (with an explicit iteration count). The
        # Monte-Carlo engine (self.simulate_equity) is never a silent fallback.
        self.monte_carlo_equity: EquityCalculator = MonteCarloEquityCalculator(
            self.simulate_equity,
        )
        try:
            self.table_equity: EquityCalculator = TableEquityCalculator(
                AggregateEquity(EquityTable()),
            )
        except FileNotFoundError:
            # Table not generated yet: the exact path returns 409 for every
            # request until the table is generated; Monte-Carlo still works on
            # explicit request.
            self.table_equity = NoTableEquityCalculator()
        # Create the web layer (thin controllers delegating to use cases)
        self.flask_app = FlaskApp(
            flask_app=self.app,
            users=self.users,
            ranges=self.ranges,
            sessions=self.sessions,
            auth=self.auth,
            register_user=self.register_user,
            login_user=self.login_user,
            current_user=self.current_user,
            create_range=self.create_range,
            update_range=self.update_range,
            get_all_ranges=self.get_all_ranges,
            get_range_by_id=self.get_range_by_id,
            get_ranges_by_user=self.get_ranges_by_user,
            delete_range=self.delete_range,
            start_training=self.start_training,
            answer_question=self.answer_question,
            end_training=self.end_training,
            global_stats=self.global_stats,
            user_stats=self.user_stats,
            player_tracking=self.player_tracking,
            get_color_slots=self.get_color_slots,
            save_color_slots=self.save_color_slots,
            get_coloring_cells=self.get_coloring_cells,
            save_coloring_cells=self.save_coloring_cells,
            table_equity=self.table_equity,
            monte_carlo_equity=self.monte_carlo_equity,
        )

    def _configure_flask(self) -> None:
        """Configure Flask from the injected Config."""
        self.app.config["SECRET_KEY"] = self.config.secret_key
        self.app.config["SQLALCHEMY_DATABASE_URI"] = self.config.database_uri
        self.app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
        # Ensure the instance folder exists so SQLite can write to it.
        import os

        os.makedirs(self.app.instance_path, exist_ok=True)
        # Accept both "/api/ranges" and "/api/ranges/" (the frontend uses
        # trailing slashes). Avoids 404s from strict_slashes default behavior.
        self.app.url_map.strict_slashes = False
        CORS(self.app, resources={r"/*": {"origins": self.config.cors_origins}})

    def run(self, host: str = "0.0.0.0", port: int = 5000, debug: bool = True) -> None:
        """Run the application."""
        with self.app.app_context():
            self.users.db.create_all()
        self.app.run(host=host, port=port, debug=debug)


if __name__ == "__main__":
    PokerTool().run()
