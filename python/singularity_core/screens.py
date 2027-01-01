"""Shared modal navigation for Textual hosts."""
from textual.screen import ModalScreen


class ScreenNavigationMixin:
    """Track Textual modal screens in the shared interaction history."""

    def interaction_event(self, type, **data):
        return self.navigation.send(type, **data)

    def push_named_screen(self, screen, callback=None):
        self.interaction_event("screen", name=type(screen).__name__)

        def completed(result):
            self.interaction_event("back")
            if callback:
                callback(result)

        try:
            return self.push_screen(screen, completed)
        except Exception:
            self.interaction_event("back")
            raise


class SingularityModalScreen(ModalScreen):
    """Modal screen with a default Escape binding."""

    BINDINGS = [("escape", "close_modal", "Close")]

    def action_close_modal(self):
        self.dismiss()
