"""Assemble a mockup template from its parts.

template = mockup<V>.head.part + mockup<V>.body.html, with mockup<V>.app.js inserted at {{APP_JS}}.
<V> is empty for the current mockup, or ".v2" for version 2. Run from ctem-deliverables/, then embed
the logos with build_mockup.py:

    python3 -I scripts/build_mockup_template.py
    python3 -I scripts/build_mockup.py ../frontend/src/images src/mockup.template.html tracker-ctem-console-mockup.html

    python3 -I scripts/build_mockup_template.py v2
    python3 -I scripts/build_mockup.py ../frontend/src/images src/mockup.v2.template.html tracker-ctem-console-mockup-v2.html
"""
import pathlib, sys

src = pathlib.Path(__file__).resolve().parent.parent / "src"
v = f".{sys.argv[1]}" if len(sys.argv) > 1 else ""
head = (src / f"mockup{v}.head.part").read_text()
body = (src / f"mockup{v}.body.html").read_text()
app = (src / f"mockup{v}.app.js").read_text()

assert body.count("{{APP_JS}}") == 1, f"mockup{v}.body.html must contain {{{{APP_JS}}}} exactly once"
out = src / f"mockup{v}.template.html"
out.write_text(head + body.replace("{{APP_JS}}", app.rstrip("\n")))
print(out)
