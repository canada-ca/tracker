"""Embed Tracker's logo assets into the mockup template so the HTML is a single portable file."""
import base64, pathlib, re, sys

root = pathlib.Path(sys.argv[1])          # tracker/frontend/src/images
src = pathlib.Path(sys.argv[2])           # template
out = pathlib.Path(sys.argv[3])           # output html

def data_uri(name):
    return "data:image/svg+xml;base64," + base64.b64encode((root / name).read_bytes()).decode()

text_svg = (root / "trackerlogo 1.svg").read_text()
text_svg = re.sub(r'fill="#5B2818"', 'style="fill:var(--logo-ink)"', text_svg, flags=re.I)
text_svg = text_svg.replace("<svg ", '<svg aria-hidden="true" focusable="false" ', 1)

html = src.read_text()
for key, val in {
    "{{GOC_SIG_DARK}}": data_uri("goc-header-logo-dark-en.svg"),
    "{{GOC_SIG_LIGHT}}": data_uri("goc-header-logo-en.svg"),
    "{{TRACKER_ICON}}": data_uri("tracker_v-03-transparent 2.svg"),
    "{{WORDMARK}}": data_uri("canada-wordmark.svg"),
    "{{TRACKER_TEXT}}": text_svg,
}.items():
    assert key in html, key
    html = html.replace(key, val)
out.write_text(html)
print(out, len(html) // 1024, "KB")
