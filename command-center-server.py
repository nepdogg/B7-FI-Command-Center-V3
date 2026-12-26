"""Local FI Command Center launcher. Standard-library Python; no PowerShell."""
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os
import sys
import threading
import urllib.error
import urllib.request
import webbrowser

VERSION = '15.0.68'
ROOT = Path(__file__).resolve().parent
URL = 'http://localhost:5500/'
REQUIRED = ('index.html', 'css/command-center.css', 'css/command-center-readable.css',
            'js/command-center.js','js/share61.js','js/fit63.js','js/management.js','management.html','css/management.css',
            'assets/kla-plus-official.png', 'assets/raiders-mini-user-shield-transparent.png')


LOG_ROOT = Path(os.environ.get('LOCALAPPDATA') or
                os.environ.get('XDG_STATE_HOME') or (Path.home() / '.local' / 'state'))
LOG_DIR = LOG_ROOT / 'B7-FI-Command-Center' / 'logs'
LOG_LOCK = threading.Lock()
LOG_EVENTS = {'ALERT_OPENED','ALERT_CHANGED','ALERT_CLEARED','LIST_REVIEW','LIST_COMBINED','LIST_CHECKED','LIST_CONFLICT','LIST_SAVE_ACCEPTED','LIST_DELETE_VERIFIED','LIST_DELETE_FAILED','LIST_SETTINGS_READBACK_MISMATCH','APP_START', 'ACTION_ATTEMPT', 'APP_ERROR', 'LOCAL_SAVE', 'LOCAL_SAVE_FAILED', 'LIST_SAVE_PENDING',
              'LIST_SAVE_START', 'LIST_SAVE_VERIFIED', 'LIST_SAVE_PAUSED',
              'LIST_HTTP_ERROR', 'LIST_TIMEOUT', 'LIST_TRANSPORT_ERROR',
              'LIST_CONNECTED', 'LIST_CHANGES_RECEIVED', 'LIST_CONNECT_FAILED',
              'AUTH_REQUIRED', 'AUTH_RESTORED', 'AUTH_SIGNED_OUT'}


def record_event(event):
    now = datetime.now(timezone.utc)
    entry = {'timestamp': now.isoformat(timespec='milliseconds'), 'version': VERSION, **event}
    line = json.dumps(entry, ensure_ascii=True, separators=(',', ':'))
    with LOG_LOCK:
        print('[CC] ' + line, flush=True)
        try:
            LOG_DIR.mkdir(parents=True, exist_ok=True)
            with (LOG_DIR / f'{now:%Y-%m-%d}.jsonl').open('a', encoding='utf-8') as log:
                log.write(line + '\n')
        except OSError as error:
            print('[WARN] Could not write activity log: ' + str(error), flush=True)



def missing_files(root=ROOT):
    return [name for name in REQUIRED if not (root / name).is_file()]


def open_browser(url=URL):
    try:
        if webbrowser.open(url, new=2):
            print('[OK] Browser launch requested.', flush=True)
            return True
    except Exception as error:
        print('[WARN] Browser launch: ' + str(error), flush=True)
    if sys.platform == 'win32':
        try:
            os.startfile(url)
            print('[OK] Windows URL handler opened.', flush=True)
            return True
        except OSError as error:
            print('[WARN] Windows URL handler: ' + str(error), flush=True)
    print('[ACTION] Open this address in Edge or Chrome: ' + url, flush=True)
    return False


def existing_version(url=URL):
    try:
        with urllib.request.urlopen(url + '_cc_health', timeout=2) as response:
            data = json.load(response)
        if data.get('app') == 'FI Command Center':
            return data.get('version')
    except (OSError, ValueError, urllib.error.URLError):
        pass
    return None


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?', 1)[0] == '/_cc_health':
            payload = json.dumps({'app': 'FI Command Center', 'version': VERSION}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(payload)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(payload)
            return
        super().do_GET()

    def do_POST(self):
        if self.path != '/_cc_event':
            self.send_error(404)
            return
        if self.headers.get('Origin') != URL.rstrip('/') or self.headers.get('Host') != 'localhost:5500':
            self.send_error(403)
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 32768 or self.headers.get_content_type() != 'application/json':
                raise ValueError('Invalid event size or content type')
            event = json.loads(self.rfile.read(size))
            if not isinstance(event, dict) or event.get('event') not in LOG_EVENTS:
                raise ValueError('Unknown event')
            payload = {'event': event['event']}
            for key in ('session', 'save', 'action', 'result', 'method', 'requestId'):
                value = event.get(key)
                if isinstance(value, str):
                    payload[key] = value[:200]
            for key in ('status', 'retryAfterMs', 'elapsedMs'):
                value = event.get(key)
                if type(value) is int and 0 <= value < 86400000:
                    payload[key] = value
            changes = event.get('changes')
            if isinstance(changes, list):
                payload['changes'] = [
                    {'tool': row['tool'][:100], 'fields': [name[:70] for name in row['fields'][:40]
                                                        if isinstance(name, str)]}
                    for row in changes[:80]
                    if isinstance(row, dict) and isinstance(row.get('tool'), str)
                    and isinstance(row.get('fields'), list)
                ]
            record_event(payload)
        except (ValueError, TypeError, UnicodeError):
            self.send_error(400, 'Invalid activity event')
            return
        self.send_response(204)
        self.end_headers()

    def log_request(self, code='-', size='-'):
        if self.path != '/_cc_event' or str(code) != '204':
            super().log_request(code, size)

    def end_headers(self):
        if self.path.split('?', 1)[0].endswith(('.html', '.css', '.js')) or self.path == '/':
            self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()


def main():
    print('FI COMMAND CENTER V' + VERSION, flush=True)
    print('[INFO] Folder: ' + str(ROOT), flush=True)
    absent = missing_files()
    if absent:
        print('[ERROR] Incomplete folder: ' + ', '.join(absent), flush=True)
        print('Extract the complete ZIP before starting. Do not run from inside the ZIP.', flush=True)
        return 1
    try:
        server = ThreadingHTTPServer(('localhost', 5500), partial(Handler, directory=str(ROOT)))
    except OSError as error:
        version = existing_version()
        if version == VERSION:
            print('[OK] This version is already running at ' + URL, flush=True)
            open_browser()
            return 0
        print('[ERROR] Cannot start the local server: ' + str(error), flush=True)
        print('[ACTION] Close the previous Command Center server window, then start again.', flush=True)
        if version:
            print('[INFO] Running version: V' + str(version), flush=True)
        return 1
    print('[OK] Local server ready: ' + URL, flush=True)
    print('[INFO] Activity logs: ' + str(LOG_DIR), flush=True)
    print('[INFO] Keep this window open. Ctrl+C stops this server.', flush=True)
    threading.Thread(target=open_browser, daemon=True).start()
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        print('\n[INFO] Server stopped.', flush=True)
    finally:
        server.server_close()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
