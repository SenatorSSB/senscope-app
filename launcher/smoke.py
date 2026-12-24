"""Start the native executable twice, verifying each response against the production tree."""
import http.client
from pathlib import Path
import subprocess as sp
import sys
import threading

if len(sys.argv) != 3:
    raise SystemExit('Usage: python launcher/smoke.py EXECUTABLE DIST_DIRECTORY')
program = Path(sys.argv[1]).resolve()
site = Path(sys.argv[2]).resolve()
if not (site/'index.html').is_file():
    raise SystemExit('Missing index.html')
for run in (1, 2):
    child = sp.Popen([program, '--serve-only'], stdout=sp.PIPE)
    timer = threading.Timer(90, child.kill)
    timer.start()
    try:
        if child.stdout.readline().strip() != b'http://127.0.0.1:48261/':
            raise SystemExit('Unexpected launcher address or startup failure')
        conn = http.client.HTTPConnection('127.0.0.1',48261,timeout=10)
        files = [p for p in site.rglob('*') if p.is_file()]
        for file in files:
            path = '/' if file == site/'index.html' else '/' + file.relative_to(site).as_posix()
            conn.request('GET',path)
            response = conn.getresponse()
            if response.status != 200 or response.read() != file.read_bytes():
                raise SystemExit(f'Mismatched response for {path}')
        conn.close()
        conflict = sp.run([program, '--serve-only'], capture_output=True, timeout=10)
        if conflict.returncode != 1 or conflict.stdout:
            raise SystemExit('Second server should refuse a busy port')
        print(f'Run {run} verified {len(files)} resources and refused a port conflict.')
    finally:
        timer.cancel()
        child.terminate()
        child.wait(timeout=10)
