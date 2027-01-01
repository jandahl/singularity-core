"""Bundle the same JavaScript engine in Python distributions."""
from pathlib import Path
import shutil

from setuptools import setup
from setuptools.command.build_py import build_py


class BuildPython(build_py):
    def run(self):
        super().run()
        target = Path(self.build_lib) / "singularity_core" / "_engine"
        target.mkdir(parents=True, exist_ok=True)
        for name in ("engine-process.js", "interaction.js"):
            shutil.copy2(Path("src") / name, target / name)
        (target / "package.json").write_text('{"type":"module"}', encoding="utf-8")
        web = Path(self.build_lib) / "singularity_core" / "_web"
        web.mkdir(parents=True, exist_ok=True)
        for source in Path("src").iterdir():
            if source.suffix in (".js", ".css", ".txt"):
                shutil.copy2(source, web / source.name)


setup(cmdclass={"build_py": BuildPython})
