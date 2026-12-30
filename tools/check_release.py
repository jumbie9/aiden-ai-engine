"""Build-time guard: synchronize release.json and both frontend titles."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
version=json.loads((root/"release.json").read_text())["version"]
workspace=root/"workspace" if (root/"workspace/index.html").exists() else root
for html in (workspace/"index.html",root/"static/index.html"):
    if "Aiden Aether "+version not in html.read_text():raise SystemExit("Version mismatch: "+str(html))
print("Aiden Aether "+version+" release labels consistent")
