"""Synchronous local transport to the shared JavaScript interaction engine."""
import json
from pathlib import Path
import shutil
import subprocess
import threading

VERSION = 1


class Engine:
    """One isolated engine per UI. Close it when the UI is disposed."""

    def __init__(self, node=None):
        bundled = Path(__file__).with_name("_engine") / "engine-process.js"
        source = Path(__file__).resolve().parents[2] / "src" / "engine-process.js"
        script = bundled if bundled.exists() else source
        executable = node or shutil.which("node")
        if not executable:
            raise RuntimeError("Singularity Core requires Node.js 18 or newer")
        self.process = subprocess.Popen(
            [executable, str(script)], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            text=True, encoding="utf-8", bufsize=1,
        )
        self.lock = threading.Lock()
        self.sequence = 0

    def dispatch(self, event=None):
        with self.lock:
            self.sequence += 1
            request = {"version": VERSION, "requestId": self.sequence, "event": event}
            try:
                self.process.stdin.write(json.dumps(request, ensure_ascii=False) + "\n")
                self.process.stdin.flush()
                line = self.process.stdout.readline()
            except (BrokenPipeError, OSError) as exc:
                raise RuntimeError("Singularity engine stopped") from exc
            if not line:
                raise RuntimeError("Singularity engine stopped")
            response = json.loads(line)
            if response.get("version") != VERSION or response.get("requestId") != self.sequence:
                raise RuntimeError("Invalid Singularity engine response")
            if "error" in response:
                raise ValueError(response["error"])
            return response

    def close(self):
        with self.lock:
            if self.process is None:
                return
            process, self.process = self.process, None
            try:
                process.stdin.close()
                process.wait(timeout=2)
            except (OSError, subprocess.TimeoutExpired):
                process.kill()
                process.wait()
            finally:
                process.stdout.close()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()
