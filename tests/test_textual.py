"""Headless Textual integration checks for the shared frontend."""
import asyncio
import unittest

from singularity_core.app import SingularityApp
from singularity_core.screens import SingularityModalScreen


class Provider:
    async def search(self, query):
        return [{"id": query, "label": query, "context": "Sample",
                 "actions": [{"id": "details", "label": "Details"}]}]

    async def run(self, item, action):
        return item["label"] + " " + action


class TextualTests(unittest.TestCase):
    def test_search_select_action_back(self):
        async def exercise():
            app = SingularityApp(Provider())
            async with app.run_test(size=(90, 30)) as pilot:
                await pilot.press("h", "o", "u", "s", "e")
                await pilot.pause(0.5)
                await pilot.press("enter", "enter")
                await pilot.pause()
                self.assertEqual(app.interaction_state["stage"], "selected")
                await pilot.press("enter")
                await pilot.pause()
                self.assertEqual(app.interaction_state["stage"], "workspace")
                self.assertEqual(app.interaction_state["output"], "house details")
                await pilot.press("escape", "escape")
                await pilot.pause()
                self.assertEqual(app.interaction_state["stage"], "searching")
                self.assertEqual(app.interaction_state["query"], "house")
                app.push_named_screen(SingularityModalScreen())
                await pilot.pause()
                self.assertEqual(app.interaction_state["screens"], ["SingularityModalScreen"])
                await pilot.press("escape")
                await pilot.pause()
                self.assertEqual(app.interaction_state["screens"], [])
        asyncio.run(exercise())


if __name__ == "__main__":
    unittest.main()
