"""Reusable Textual widgets. Application data and actions stay in the host."""
from textual import on, work
from textual.message import Message
from textual.widgets import Input, Static, Button
from textual.containers import VerticalScroll, Horizontal
from rich.text import Text


class SearchBar(Input):
    class Searched(Message):
        def __init__(self, value):
            super().__init__()
            self.value = value

    class EnterPressed(Message):
        pass

    def __init__(self, *args, navigation=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.navigation = navigation

    @on(Input.Changed)
    def changed(self, event):
        if self.navigation:
            self.navigation.query(event.value)
        self.debounce(event.value)

    @work(exclusive=True)
    async def debounce(self, value):
        import asyncio
        await asyncio.sleep(0.25)
        if value == self.value:
            self.post_message(self.Searched(value))

    @on(Input.Submitted)
    def submitted(self, event):
        self.post_message(self.EnterPressed())

    def action_clear(self):
        self.value = ""
        self.post_message(self.Searched(""))


class SuggestionList(VerticalScroll):
    class ItemSelected(Message):
        def __init__(self, item):
            super().__init__()
            self.item = item

    def __init__(self, navigation=None, **kwargs):
        super().__init__(**kwargs)
        self.navigation = navigation
        self.results = []
        self._selected_index = 0
        self.can_focus = True

    @property
    def selected_index(self):
        return self.navigation.state["index"] if self.navigation else self._selected_index

    @selected_index.setter
    def selected_index(self, index):
        index = max(0, min(max(0, len(self.results) - 1), index))
        self._selected_index = index
        if self.navigation:
            self.navigation.send("focusResult", index=index)
        if self.is_mounted:
            self.render_results()

    def update_results(self, results):
        self.results = list(results)
        if self.navigation:
            self.navigation.results(len(self.results))
        self.selected_index = 0
        self.render_results()

    def render_results(self):
        self.remove_children()
        limit = getattr(self.app, "results_limit", None)
        items = self.results[:limit] if isinstance(limit, int) and limit > 0 else self.results
        if not items:
            self.mount(Static("Start typing to search...", classes="suggestions-placeholder"))
            return
        self.mount(Static(Text("  Name                          Type      Source  Detail", style="bold"),
                          classes="suggestions-header"))
        for index, item in enumerate(items):
            text = self.format_result(item, index == self.selected_index)
            self.mount(Static(text, classes="suggestion-item"))

    def format_result(self, item, selected):
        if hasattr(self, "_format_result"):
            return self._format_result(item, selected)
        text = Text("▶ " if selected else "  ", style="yellow")
        text.append(str(item.get("name", item.get("label", ""))), style="bold")
        for key in ("type", "source_file", "vdom", "detail", "context"):
            if item.get(key):
                text.append("  " + str(item[key]), style="dim")
        return text

    def move(self, delta):
        if self.results:
            if self.navigation:
                self.navigation.send("move", delta=delta)
            else:
                self.selected_index = max(0, min(len(self.results) - 1, self.selected_index + delta))
            self.render_results()

    def on_key(self, event):
        if event.key in ("down", "j", "up", "k"):
            self.move(1 if event.key in ("down", "j") else -1)
            event.prevent_default()
            event.stop()
        elif event.key == "enter" and self.results:
            self.post_message(self.ItemSelected(self.results[self.selected_index]))
            event.prevent_default()
            event.stop()


class ActionTabs(Horizontal):
    class TabSelected(Message):
        def __init__(self, tab_id, tab_label):
            super().__init__()
            self.tab_id, self.tab_label = tab_id, tab_label

    def __init__(self, tabs=(), navigation=None, **kwargs):
        super().__init__(**kwargs)
        self.navigation = navigation
        self.tabs = list(tabs)
        self.selected_tab = self.tabs[0]["id"] if self.tabs else "details"
        self._buttons = []
        self.can_focus = True
        self.classes = "action-tabs"

    def compose(self):
        self._buttons = []
        for tab in self.tabs:
            import hashlib
            import re
            id = str(tab["id"])
            safe_id = id if re.fullmatch(r"[a-zA-Z0-9_-]+", id) else hashlib.sha256(id.encode()).hexdigest()
            button = Button(Text(str(tab["label"])), id="tab-" + safe_id, classes="action-tab")
            button.hidden = False
            self._buttons.append(button)
            yield button

    def allowed(self):
        if not self._buttons:
            return self.tabs
        return [tab for tab, button in zip(self.tabs, self._buttons) if not button.hidden]

    def _select_tab(self, tab_id):
        tab = next((tab for tab in self.allowed() if tab["id"] == tab_id), None)
        if not tab:
            return
        self.selected_tab = tab_id
        if self.navigation and self.navigation.state["selected"]:
            actions = self.allowed()
            self.navigation.send("configureActions", actions=actions)
            self.navigation.action(tab_id)
        for candidate, button in zip(self.tabs, self._buttons):
            button.classes = "action-tab selected" if candidate["id"] == tab_id else "action-tab"
        self.post_message(self.TabSelected(tab_id, tab["label"]))

    def set_allowed(self, ids):
        for tab, button in zip(self.tabs, self._buttons):
            button.hidden = tab["id"] not in ids
            button.display = not button.hidden
        allowed = self.allowed()
        if allowed and self.selected_tab not in ids:
            self._select_tab(allowed[0]["id"])

    def _cycle(self, delta):
        tabs = self.allowed()
        if tabs:
            if self.navigation and self.navigation.state["selected"]:
                self.navigation.send("configureActions", actions=tabs)
                state = self.navigation.send("moveAction", delta=delta)
                index = state["actionIndex"]
            else:
                index = next((i for i, t in enumerate(tabs) if t["id"] == self.selected_tab), 0)
                index = (index + delta) % len(tabs)
            self._select_tab(tabs[index]["id"])

    def _select_previous_tab(self):
        self._cycle(-1)

    def _select_next_tab(self):
        self._cycle(1)

    def on_button_pressed(self, event):
        for tab, button in zip(self.tabs, self._buttons):
            if event.button is button:
                self._select_tab(tab["id"])
                event.stop()
                return

    def on_key(self, event):
        if event.key in ("left", "right"):
            self._cycle(-1 if event.key == "left" else 1)
            event.prevent_default()
            event.stop()
        elif event.key == "enter" and self.has_focus:
            self._select_tab(self.selected_tab)
            event.prevent_default()
            event.stop()


class DetailView(VerticalScroll):
    pass
