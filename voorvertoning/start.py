#!/usr/bin/env python3
"""Voorvertoning van mylastbike.com op je eigen computer.

Starten:            python3 voorvertoning/start.py
Zonder browser:     python3 voorvertoning/start.py --geen-browser
Andere poort:       python3 voorvertoning/start.py --poort 8001
Voor een artifact:  python3 voorvertoning/start.py --bouw MAP

Er is niets extra's te installeren. De site is alleen op deze computer te zien.
Opmerkingen en tekstwijzigingen komen in voorvertoning/wijzigingen.json.
"""
import argparse, json, os, re, shutil, subprocess, sys, threading, webbrowser, zlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

HIER = Path(__file__).resolve().parent
REPO = HIER.parent
OPSLAG = HIER / "wijzigingen.json"
API = "/voorvertoning/api"
SLOT = threading.Lock()


def git(*a, tijd=10):
    try:
        r = subprocess.run(["git", "-C", str(REPO), *a], capture_output=True, text=True, timeout=tijd,
                           env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
        return r.stdout.strip() if r.returncode == 0 else ""
    except (OSError, subprocess.TimeoutExpired):
        return ""


def pagina(lokaal):
    """index.html met de aanklikbalk en voorbeeld-bikefitters voor de kaart erbij. Het bestand zelf verandert niet."""
    h = (REPO / "index.html").read_text(encoding="utf-8")
    map_ = "/voorvertoning/" if lokaal else ""
    data = f' data-versie="{git("rev-parse", "--short", "HEAD")}"' + (' data-opslag="lokaal"' if lokaal else "")
    for oud, nieuw in (("<html", "<html" + data),
                       ("</head>", f'  <link rel="stylesheet" href="{map_}voorvertoning.css">\n'
                                  f'  <script src="{map_}voorbeeld-bikefitters.js"></script>\n</head>'),
                       ("</body>", f'  <script src="{map_}voorvertoning.js"></script>\n</body>')):
        if oud not in h:
            sys.exit(f"{oud} niet gevonden in index.html")
        h = h.replace(oud, nieuw, 1)
    return re.sub(r"<title>.*?</title>", "<title>Voorvertoning mylastbike.com</title>", h, count=1, flags=re.S)


def stempel():
    """Verandert zodra een bestand van de site verandert, dan laadt de browser opnieuw."""
    b = [REPO / "index.html", HIER / "voorvertoning.js", HIER / "voorvertoning.css", HIER / "voorbeeld-bikefitters.js"]
    for m in ("css", "js", "img"):
        b += sorted((REPO / m).rglob("*"))
    return str(zlib.crc32(repr([(str(p), p.stat().st_mtime_ns) for p in b if p.is_file()]).encode()))


def lees():
    return json.loads(OPSLAG.read_text(encoding="utf-8")) if OPSLAG.exists() else {}


def schrijf(d):
    t = OPSLAG.with_suffix(".tmp")
    t.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(t, OPSLAG)


class Server(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(REPO), **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def stuur(self, code, tekst, soort):
        b = tekst.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", soort + "; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(b)

    def json(self, code, d):
        self.stuur(code, json.dumps(d, ensure_ascii=False), "application/json")

    def mag(self):
        """Alleen deze computer, en alleen de voorvertoning zelf mag wijzigingen lezen of bewaren."""
        host = self.headers.get("Host", "").rsplit(":", 1)[0]
        pad = unquote(urlsplit(self.path).path)
        if host not in ("localhost", "127.0.0.1") or any(d.startswith(".") for d in pad.split("/")):
            self.json(403, {"fout": "geweigerd"})
            return None
        if pad.startswith(API) and self.headers.get("X-Voorvertoning") != "1":
            self.json(403, {"fout": "geweigerd"})
            return None
        return pad

    def do_GET(self):
        pad = self.mag()
        if pad is None:
            return
        if pad in ("/", "/index.html"):
            self.stuur(200, pagina(True), "text/html")
        elif pad == API:
            try:
                with SLOT:
                    d = lees()
            except ValueError:
                return self.json(500, {"fout": "wijzigingen.json is niet leesbaar"})
            self.json(200, {"docs": d, "stempel": stempel()})
        else:
            super().do_GET()

    do_HEAD = do_GET

    def bewerk(self, verander):
        pad = self.mag()
        if pad is None:
            return
        m = re.fullmatch(re.escape(API) + r"/([A-Za-z0-9_-]{1,60})", pad)
        if not m:
            return self.json(404, {"fout": "onbekend"})
        try:
            with SLOT:
                d = lees()
                verander(d, m[1])
                schrijf(d)
        except (ValueError, OSError) as e:
            return self.json(400, {"fout": str(e)})
        self.json(200, {"ok": True})

    def do_PUT(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 262144:
            return self.json(413, {"fout": "te groot"})
        ruw = self.rfile.read(n)

        def zet(d, id_):
            w = json.loads(ruw)
            if not isinstance(w, dict):
                raise ValueError("geen object")
            d[id_] = w
        self.bewerk(zet)

    def do_DELETE(self):
        self.bewerk(lambda d, id_: d.pop(id_, None))


def bouw(doel):
    """Losse map voor een artifact: zelfde site, plus de balk."""
    doel = Path(doel).resolve()
    if doel.exists() and any(doel.iterdir()):
        sys.exit(f"{doel} is niet leeg. Kies een nieuwe map.")
    doel.mkdir(parents=True, exist_ok=True)
    for m in ("css", "js", "img"):
        shutil.copytree(REPO / m, doel / m)
    for b in ("voorvertoning.js", "voorvertoning.css", "voorbeeld-bikefitters.js"):
        shutil.copy(HIER / b, doel / b)
    (doel / "index.html").write_text(re.sub(r"\?v=[\w.-]+", "", pagina(False)), encoding="utf-8")
    print(f"Klaar: {doel}")


def controleer_versie():
    git("fetch", "-q", "origin", "main", tijd=15)      # zonder internet gaat de voorvertoning gewoon door
    achter = git("rev-list", "--count", "HEAD..origin/main")
    if achter and achter != "0":
        print(f"Let op: op main in GitHub staan {achter} nieuwere wijzigingen. Haal die eerst op.", flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Voorvertoning van mylastbike.com op je eigen computer")
    p.add_argument("--poort", type=int, default=8000)
    p.add_argument("--geen-browser", action="store_true")
    p.add_argument("--bouw", metavar="MAP", help="maak een losse map voor een artifact in Claude")
    a = p.parse_args()
    if a.bouw:
        bouw(a.bouw)
        sys.exit()
    for poort in range(a.poort, a.poort + 20):
        try:
            s = ThreadingHTTPServer(("127.0.0.1", poort), Server)
            break
        except OSError:
            continue
    else:
        sys.exit("Geen vrije poort gevonden. Probeer --poort 9000.")
    url = f"http://localhost:{poort}/"
    tak = git("rev-parse", "--abbrev-ref", "HEAD")
    print(f"Voorvertoning: {url}\n" + (f"Branch: {tak}\n" if tak else "") + "Stoppen: Ctrl+C", flush=True)
    threading.Thread(target=controleer_versie, daemon=True).start()
    if not a.geen_browser:
        threading.Timer(.5, webbrowser.open, [url]).start()
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        print("\nGestopt.")
