"""Assemble src/mockup.template.html from its parts.

template = mockup.head.part + mockup.body.html, with mockup.app.js inserted at {{APP_JS}}.
Run from ctem-deliverables/, then embed the logos with build_mockup.py:

    python3 -I scripts/build_mockup_template.py
    python3 -I scripts/build_mockup.py ../frontend/src/images src/mockup.template.html tracker-ctem-console-mockup.html
"""
import pathlib

src = pathlib.Path(__file__).resolve().parent.parent / "src"
head = (src / "mockup.head.part").read_text()
body = (src / "mockup.body.html").read_text()
app = (src / "mockup.app.js").read_text()

assert body.count("{{APP_JS}}") == 1, "mockup.body.html must contain {{APP_JS}} exactly once"
out = src / "mockup.template.html"
out.write_text(head + body.replace("{{APP_JS}}", app.rstrip("\n")))
print(out)
