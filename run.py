#!/usr/bin/env python3
"""Starts a tiny local web server and opens the show in your browser."""
import http.server, socketserver, webbrowser, os, sys

os.chdir(os.path.dirname(os.path.abspath(__file__)))

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, *a):
        pass

socketserver.ThreadingTCPServer.allow_reuse_address = True
for port in range(8000, 8020):
    try:
        httpd = socketserver.ThreadingTCPServer(("0.0.0.0", port), Handler)
        break
    except OSError:
        continue
else:
    sys.exit("No free port found")

url = f"http://localhost:{port}/index.html"
print(f"\nDrone Photo Show running at {url}\nPress Ctrl+C to stop.\n")
webbrowser.open(url)
try:
    httpd.serve_forever()
except KeyboardInterrupt:
    print("Stopped.")
