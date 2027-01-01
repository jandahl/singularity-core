from singularity_core.app import SingularityApp


class Atlas:
    def search(self, query):
        return [
            {"id": id, "label": name, "context": kind,
             "actions": [{"id": "overview", "label": "Overview"}]}
            for id, name, kind in [
                ("one", "Orion", "Constellation"),
                ("two", "Orion", "Nebula"),
                ("three", "Lyra", "Constellation"),
            ] if query.lower() in name.lower()
        ]

    def run(self, item, action):
        return item["label"] + " · " + item["context"]


if __name__ == "__main__":
    SingularityApp(Atlas()).run()
