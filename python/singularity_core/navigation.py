"""Convenience adapter for hosts that already own their search and rendering."""
from .bridge import Engine


class Navigation:
    def __init__(self):
        self.engine = None
        self._state = None

    @property
    def state(self):
        if self.engine is None:
            self.engine = Engine()
            self._state = self.engine.dispatch()["state"]
        return self._state

    def send(self, type, **data):
        if self.engine is None:
            _ = self.state
        response = self.engine.dispatch(dict(type=type, **data))
        self._state = response["state"]
        return self._state

    def query(self, value):
        self.send("query", value=value)

    def results(self, count):
        pending = self.state["pending"]
        if pending and pending["type"] == "search":
            self.send("results", id=pending["id"], items=[{"id": str(i)} for i in range(count)])

    def select(self, index, actions):
        self.send("select", index=index)
        self.send("configureActions", actions=actions)

    def action(self, id):
        self.send("action", id=id)

    def close(self):
        if self.engine:
            self.engine.close()
            self.engine = None
            self._state = None

    def __del__(self):
        try:
            self.close()
        except Exception:
            pass
