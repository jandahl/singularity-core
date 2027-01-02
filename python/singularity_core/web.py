"""Access the browser modules bundled in a Singularity Core distribution."""

from importlib import resources

WEB_ASSETS = frozenset({
    "singularity.js", "interaction.js", "navigation.js", "tasks.js", "view.js",
    "router.js", "query-router.js", "controls.js", "workspace-dialog.js", "presentation.js", "dialog-header.js", "singularity.css", "glass.js", "singularity-glass.css",
    "liquidglass-vendor.js", "es-HHUKSKAF.js", "chunk-I2KLQ2HA.js",
    "liquidglass-LICENSE.txt", "liquidglass-NOTICES.txt",
})


def read_web_asset(name: str) -> bytes:
    """Read an allowlisted browser asset from the installed wheel."""
    if name not in WEB_ASSETS:
        raise FileNotFoundError(name)
    return resources.files("singularity_core").joinpath("_web").joinpath(name).read_bytes()
