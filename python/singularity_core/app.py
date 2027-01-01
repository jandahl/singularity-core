"""A provider driven Textual frontend for Singularity."""
import asyncio
import inspect
from textual.app import App, ComposeResult
from textual.widgets import Header, Footer, Static
from textual.containers import Vertical
from rich.text import Text

from .bridge import Engine
from .screens import ScreenNavigationMixin
from .widgets import SearchBar, SuggestionList, ActionTabs, DetailView


class SingularityApp(ScreenNavigationMixin, App):
    BINDINGS = [("escape", "back", "Back"), ("ctrl+q", "quit", "Quit")]

    def __init__(self, provider, **kwargs):
        super().__init__(**kwargs)
        self.provider = provider
        self.engine = None
        self.interaction_state = None
        self._work_task = None
        self.items = []

    def compose(self) -> ComposeResult:
        yield Header()
        yield SearchBar(placeholder="Start typing…", id="query")
        with Vertical():
            yield SuggestionList(id="results")
            yield ActionTabs(id="actions")
            yield DetailView(Static("", id="output"), id="details")
        yield Footer()

    def on_mount(self):
        self.engine = Engine()
        self.interaction_state = self.engine.dispatch()["state"]
        self.query_one("#query").focus()
        self._visibility()

    def send(self, type, **data):
        self.interaction_state = self.engine.dispatch(dict(type=type, **data))["state"]

    def interaction_event(self, type, **data):
        return self.send(type, **data)

    def _visibility(self):
        searching = self.interaction_state["stage"] in ("idle", "searching")
        self.query_one("#results").display = searching
        self.query_one("#actions").display = not searching
        self.query_one("#details").display = not searching

    def _cancel(self):
        if self._work_task:
            self._work_task.cancel()
            self._work_task = None

    def on_input_changed(self, event):
        if event.input.id == "query" and self.engine:
            self._cancel()
            self.send("query", value=event.value)
            self.items = []
            self.query_one("#results").update_results([])
            self._visibility()
            if self.interaction_state["pending"]:
                self._work_task = asyncio.create_task(self._search(self.interaction_state["pending"]["id"], event.value.strip()))

    async def _call(self, fn, *args):
        if inspect.iscoroutinefunction(fn):
            return await fn(*args)
        value = await asyncio.to_thread(fn, *args)
        return await value if inspect.isawaitable(value) else value

    async def _search(self, id, query):
        try:
            await asyncio.sleep(.18)
            response = await self._call(self.provider.search, query)
            items = response if isinstance(response, list) else response["items"]
            if not self.interaction_state["pending"] or self.interaction_state["pending"]["id"] != id:
                return
            self.send("results", id=id, items=items)
            self.items = items
            self.query_one("#results").update_results(items)
        except asyncio.CancelledError:
            pass
        except Exception as error:
            self.send("error", id=id, message=str(error))
            self.notify(str(error), severity="error")

    def on_key(self, event):
        if not self.interaction_state or self.screen is not self.screen_stack[0]:
            return
        from .keys import route_keys
        route_keys(event, search=self.query_one("#query", SearchBar),
                   suggestions=self.query_one("#results", SuggestionList),
                   tabs=self.query_one("#actions", ActionTabs),
                   drilling=self.interaction_state["stage"] in ("selected", "workspace"),
                   close=self.action_back, focused=self.focused)

    def on_search_bar_enter_pressed(self, event):
        self.query_one("#results").focus()

    def on_suggestion_list_item_selected(self, event):
        index = self.query_one("#results").selected_index
        self.send("select", index=index)
        item = self.interaction_state["selected"]
        if not item:
            return
        self._visibility()
        self.query_one("#output", Static).update(Text(str(item.get("context", ""))))
        tabs = self.query_one("#actions", ActionTabs)
        tabs.remove()
        # Mount a new tab bar after the old one has left the DOM.
        async def replace():
            await tabs.remove()
            new = ActionTabs(item.get("actions", []), id="actions")
            await self.query_one(Vertical).mount(new, before=self.query_one("#details"))
            new.focus()
        self.run_worker(replace())

    def on_action_tabs_tab_selected(self, event):
        self._cancel()
        self.send("action", id=event.tab_id)
        pending = self.interaction_state["pending"]
        if pending and pending["type"] == "run":
            self._work_task = asyncio.create_task(self._run(pending["id"], event.tab_id))

    async def _run(self, id, action):
        try:
            value = await self._call(self.provider.run, self.interaction_state["selected"], action)
            if not self.interaction_state["pending"] or self.interaction_state["pending"]["id"] != id:
                return
            self.send("result", id=id, value=value)
            self.query_one("#output", Static).update(Text(str(value)))
        except asyncio.CancelledError:
            pass
        except Exception as error:
            self.send("error", id=id, message=str(error))
            self.query_one("#output", Static).update(Text(str(error)))

    def action_back(self):
        if self.interaction_state["screens"]:
            self.screen.dismiss()
            return
        self._cancel()
        if self.interaction_state["stage"] == "workspace":
            self.send("back")
            self._visibility()
            self.query_one("#actions").focus()
        elif self.interaction_state["stage"] == "selected":
            self.send("back")
            self._visibility()
            results = self.query_one("#results", SuggestionList)
            results.selected_index = self.interaction_state["index"]
            results.render_results()
            results.focus()
        else:
            self.query_one("#query").focus()

    def on_unmount(self):
        self._cancel()
        if self.engine:
            self.engine.close()
