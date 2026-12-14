"""Build the standalone HTML and the lightweight GitHub Pages site."""
from base64 import b64encode
from pathlib import Path

root = Path(__file__).resolve().parent
site = root / 'docs'
assets = site / 'vendor'
template = (root / 'layout.html').read_text()
code = (root / 'app.js').read_text().replace(
    '// @game@', (root / 'effects.js').read_text() + (root / 'game.js').read_text()
)
files = {
    'three': 'three.min.js',
    'vision': 'vision_bundle.mjs',
    'loader': 'vision_wasm_internal.js',
    'wasm': 'vision_wasm_internal.wasm',
    'model': 'hand.task',
}

standalone = template.replace('@app@', code)
for name in files.values():
    standalone = standalone.replace('@' + name + '@', b64encode((assets / name).read_bytes()).decode())
(root / 'index.html').write_text(standalone)

# Web browsers can load the JS, WebAssembly and model from same-origin URLs.
head, bootstrap = template.split('const dataFiles=', 1)
entry = bootstrap[bootstrap.index('const lib='):]
entry = entry.replace('@app@', code).replace("modelAssetBuffer:bytes('model')", "modelAssetPath:blob('model')")
urls = {key: 'vendor/' + name for key, name in files.items()}
web = head + f'const files={urls!r}\nfunction blob(key){{return new URL(files[key],document.baseURI).href}}\n' + entry
(site / 'index.html').write_text(web)
