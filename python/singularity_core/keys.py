"""Shared Textual key routing for hosts with custom screen layouts."""
from textual.widgets import Input


def route_keys(event, *, search, suggestions, tabs, drilling, close,
               tab_input_ids=(), focused=None):
    """Route shell keys while leaving editing and modal input to native widgets.

    The host calls this only on its main screen. Screen handlers own their keys.
    """
    key = event.key
    if isinstance(focused, Input) and focused is not search:
        if key not in ("left", "right") or focused.id not in tab_input_ids:
            return

    if len(key) == 1 and key.isprintable():
        if search.has_focus:
            return
        if drilling and not search.has_focus:
            close()
            search.value += key
            search.focus()
            search.cursor_position = len(search.value)
            event.prevent_default()
            return
        if not search.has_focus and not drilling:
            search.focus()
            return

    if key in ("up", "down", "j", "k") and not drilling:
        if suggestions.has_focus:
            return
        if search.has_focus and suggestions.results:
            delta = 1 if key in ("down", "j") else -1
            suggestions.selected_index = max(0, min(len(suggestions.results) - 1,
                                                   suggestions.selected_index + delta))
            event.prevent_default()
            return

    if key in ("left", "right") and drilling:
        if key == "left":
            tabs._select_previous_tab()
        else:
            tabs._select_next_tab()
        tabs.focus()
        event.prevent_default()
