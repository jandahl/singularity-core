"""Run with PYTHONPATH=python python3 -m unittest discover -s tests -p test_python.py."""
import unittest
import json
from pathlib import Path
from singularity_core import Engine, Navigation


class BridgeTests(unittest.TestCase):
    def test_isolated_engines_and_stale_results(self):
        with Engine() as a, Engine() as b:
            first = a.dispatch({"type": "query", "value": "a"})
            a.dispatch({"type": "query", "value": "b"})
            stale = a.dispatch({"type": "results", "id": first["state"]["pending"]["id"], "items": []})
            self.assertEqual(stale["state"]["query"], "b")
            self.assertEqual(b.dispatch()["state"]["stage"], "idle")

    def test_shared_navigation_trace(self):
        trace = json.loads((Path(__file__).parent / "fixtures" / "navigation.json").read_text())
        with Engine() as engine:
            for step in trace:
                state = engine.dispatch(step["event"])["state"]
                observed = dict(state, pendingId=(state["pending"] or {}).get("id"),
                                selectedId=(state["selected"] or {}).get("id"))
                for key, value in step["expect"].items():
                    self.assertEqual(observed.get(key), value)

    def test_navigation(self):
        nav = Navigation()
        try:
            nav.query("sample")
            nav.results(2)
            nav.select(1, [{"id": "details", "label": "Details"}])
            nav.action("details")
            self.assertEqual(nav.state["stage"], "workspace")
            nav.send("back")
            nav.send("back")
            self.assertEqual(nav.state["index"], 1)
        finally:
            nav.close()


if __name__ == "__main__":
    unittest.main()
