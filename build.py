"""Build the source entry point and the standalone HTML from the same manifest."""
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STYLE = 'src/ui/style.css'
MIME_TYPES = {'.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.mp3': 'audio/mpeg'}


def read(relative_path):
    return (ROOT / relative_path).read_text(encoding='utf-8')


def script(code):
    escaped = code.replace('</script', r'<\/script')
    return f'<script>{escaped}</script>'


def data_uri(relative_path):
    path = ROOT / relative_path
    encoded = base64.b64encode(path.read_bytes()).decode('ascii')
    return f'data:{MIME_TYPES[path.suffix]};base64,{encoded}'


def build():
    scripts = json.loads(read('src/load-order.json'))
    assets = json.loads(read('assets/catalog.json'))
    shell = read('src/ui/shell.html')
    asset_paths = script('window.assetPaths=' + json.dumps(assets) + ';')
    source_tags = [asset_paths, *(f'<script src="{path}"></script>' for path in scripts)]
    local_entry = shell.replace('<!-- BUILD_SCRIPTS -->', '\n'.join(source_tags))
    (ROOT / 'index.html').write_text(local_entry, encoding='utf-8')

    encoded_assets = {name: data_uri(path) for name, path in assets.items()}
    embedded = script('window.EMBED=' + json.dumps(encoded_assets) + ';')
    code = script('\n;\n'.join(read(path) for path in scripts))
    document = shell.replace('<!-- BUILD_SCRIPTS -->', '\n'.join([asset_paths, embedded, code]))
    document = document.replace(f'<link rel="stylesheet" href="{STYLE}" />', f'<style>{read(STYLE)}</style>')
    document = document.replace(f'<link rel="stylesheet" href="{STYLE}">', f'<style>{read(STYLE)}</style>')
    if f'href="{STYLE}"' in document:
        raise ValueError('The offline build still references the external stylesheet')
    notices = '\n'.join(read(path) for path in ['CREDITS.txt', 'licenses/THREE-LICENSE.txt'])
    document = document.replace('</html>', f'<!--\n{notices}\n-->\n</html>')
    (ROOT.parent / 'Blackout-Keep-Motion.html').write_text(document, encoding='utf-8')


if __name__ == '__main__':
    build()
