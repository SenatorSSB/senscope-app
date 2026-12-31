"""Build the five private desktop archives on a Mac from a clean Senscope checkout."""
import hashlib
import os
from pathlib import Path
import plistlib
import shutil
import subprocess as sp
import sys
import tarfile
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
VERSION = (ROOT / 'VERSION').read_text().strip()
ARCHES = {'amd64': 'x64', 'arm64': 'arm64'}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(work, target, arch, path, revision):
    flags = '-s -w -buildid= -X main.revision=' + revision
    if target == 'windows':
        flags += ' -H=windowsgui'
    sp.run(['go', 'build', '-trimpath', '-buildvcs=false', '-ldflags', flags, '-o', path, '.'],
           cwd=work, check=True, env=dict(os.environ, GOOS=target, GOARCH=arch, CGO_ENABLED='0'))


def mac_app(work, folder, revision):
    app = folder / 'Senscope.app'
    contents = app / 'Contents'
    (contents / 'MacOS').mkdir(parents=True)
    (contents / 'Resources').mkdir()
    shutil.copyfile(HERE / 'artwork/Senscope.icns', contents / 'Resources/Senscope.icns')
    info = dict(CFBundleName='Senscope', CFBundleDisplayName='Senscope',
                CFBundleIdentifier='io.github.senatorssb.senscope',
                CFBundleExecutable='Senscope', CFBundleIconFile='Senscope.icns',
                CFBundlePackageType='APPL', CFBundleInfoDictionaryVersion='6.0',
                CFBundleShortVersionString='0.1.0', CFBundleVersion='2',
                LSMinimumSystemVersion='13.0', LSUIElement=True,
                NSHighResolutionCapable=True)
    (contents / 'Info.plist').write_bytes(plistlib.dumps(info))
    exe = contents / 'MacOS/Senscope'
    for arch in ARCHES:
        build(work, 'darwin', arch, work / arch, revision)
    sp.run(['lipo', '-create', work / 'amd64', work / 'arm64', '-output', exe], check=True)
    arches = sp.check_output(['lipo', '-archs', exe], text=True).split()
    if sorted(arches) != ['arm64', 'x86_64']:
        raise ValueError(f'Unexpected Mac architectures {arches}')
    sp.run(['codesign', '--force', '--sign', '-', '--timestamp=none', app], check=True)
    sp.run(['codesign', '--verify', '--strict', '--deep', app], check=True)
    if revision not in sp.check_output([exe, '--version'], text=True):
        raise ValueError('Launcher revision mismatch')


def archive(folder, path):
    # Exclude user IDs, local paths, extended attributes and Finder metadata.
    files = sorted(p for p in folder.rglob('*') if p.is_file())
    if path.suffix == '.zip':
        with zipfile.ZipFile(path, 'x', compression=zipfile.ZIP_DEFLATED) as z:
            for file in files:
                z.write(file, file.relative_to(folder.parent))
    else:
        with tarfile.open(path, 'x:gz') as tar:
            for file in files:
                item = tar.gettarinfo(file, str(file.relative_to(folder.parent)))
                item.uid = item.gid = 0
                item.uname = item.gname = ''
                with file.open('rb') as data:
                    tar.addfile(item, data)


def package(out):
    def git(*args):
        return sp.check_output(['git', *args], cwd=ROOT, text=True).strip()
    if git('status', '--porcelain') or VERSION != 'v0.1.0-beta.1.1':
        raise ValueError('Use a clean beta checkout and matching version metadata')
    revision = git('rev-parse', 'HEAD')
    out.mkdir(parents=True, exist_ok=False)
    sp.run(['npm', 'run', 'build:web'], cwd=ROOT, check=True,
           env=dict(os.environ, SENSCOPE_HOST_SOURCE=revision))
    site = ROOT / 'apps/web/dist'
    if any(p.is_symlink() or p.name.startswith(('.', '_')) for p in site.rglob('*')):
        raise ValueError('Unexpected hidden or linked web file')
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        for path in [*HERE.glob('*.go'), HERE/'go.mod']:
            shutil.copyfile(path, work/path.name)
        shutil.copytree(site, work/'site')
        shutil.copytree(HERE/'artwork', work/'artwork')
        sp.run(['go-winres','make','--in','artwork/winres.json','--arch',','.join(ARCHES)], cwd=work, check=True)
        sp.run(['go','test','-count=1','./...'], cwd=work, check=True)
        for target in ['macOS', 'windows', 'linux']:
            for arch in (['universal'] if target == 'macOS' else ARCHES):
                label = target + '-' + ARCHES.get(arch, arch)
                folder = work / label / 'Senscope'
                folder.mkdir(parents=True)
                name = 'Senscope-' + VERSION + '-' + label
                print('Packaging', name, flush=True)
                if target == 'macOS':
                    mac_app(work, folder, revision)
                else:
                    build(work, target, arch, folder/('Senscope.exe' if target=='windows' else 'Senscope'), revision)
                notices = folder / 'Notices'
                shutil.copytree(HERE/'notices', notices)
                for src in ('LICENSE.md','SUPPLEMENT.md','THIRD_PARTY_NOTICES.md','contracts/glyph-package-v1/wire/glyph/LICENSE',
                            'docs/research/ultimate-20261214/parameters/ParamLabels.LICENSE'):
                    shutil.copyfile(ROOT/src, notices/Path(src).name)
                (folder/'Start here.txt').write_text((HERE/'start'/f'{target}.txt').read_text() +
                    '\n' + (HERE/'start/common.txt').read_text() + f'\nSenscope {VERSION}\nSource {revision}\n',
                    encoding='utf-8')
                for file in folder.rglob('*'):
                    file.chmod(0o755 if file.is_dir() or file.name in ('Senscope','Senscope.exe') else 0o644)
                archive(folder, out/(name + ('.tar.gz' if target == 'linux' else '.zip')))
    files = sorted(out.iterdir())
    (out/'SHA256SUMS').write_text(''.join(f'{sha(file)}  {file.name}\n' for file in files))
    if git('status','--porcelain') or git('rev-parse','HEAD') != revision:
        raise ValueError('Source changed during packaging')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 launcher/package.py NEW_OUTPUT_DIRECTORY')
    package(Path(sys.argv[1]).resolve())
