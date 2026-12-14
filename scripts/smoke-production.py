"""Read-only OkiFit smoke checks. No credentials, accounts, checkout or telemetry."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
import re
import sys
import urllib.request

ORIGIN = "https://okifit.okimonkey.com"
PATHS = ["/", "/healthz", "/api/billing/config", "/api/native-billing/config",
         "/api/ai/status", "/privacypolicy.html", "/terms.html", "/delete-account",
         "/manifest.webmanifest", "/sw.js", "/icon-512.png", "/api/me"]


def check(path):
    result = {"path": path}
    try:
        try:
            response = urllib.request.urlopen(ORIGIN + path, timeout=25)
        except urllib.error.HTTPError as error:
            if path != "/api/me" or error.code != 401:
                raise
            response = error
        with response:
            body = response.read()
            result["status"] = response.status
            assert response.geturl() == ORIGIN + path
            assert response.status == (401 if path == "/api/me" else 200)
            assert body
        if path in ("/", "/delete-account"):
            result["entry"] = re.search(rb'/assets/index-[\w-]+\.js', body).group().decode()
        elif path == "/healthz":
            assert body.strip() == b"ok"
        elif path.endswith(".html"):
            assert b"okifit" in body.lower()
            result["has_email"] = bool(re.search(rb'[\w.+-]+@[\w.-]+\.[a-z]+', body))
        elif path == "/manifest.webmanifest":
            assert json.loads(body)["display"] == "standalone"
        elif path.endswith(".png"):
            assert body.startswith(b"\x89PNG")
        elif path.startswith("/api/") and path != "/api/me":
            data = json.loads(body)
            assert isinstance(data["enabled"], bool)
            keys = ("enabled", "vision", "prices", "freeAiWeekly", "trialDays", "family", "familySize")
            result["config"] = {key: data[key] for key in keys if key in data}
        elif path == "/sw.js":
            assert b"addEventListener" in body
            result["sha256"] = hashlib.sha256(body).hexdigest()
        result["passed"] = True
    except Exception as error:
        result.update(passed=False, error=type(error).__name__)
    return result


if __name__ == "__main__":
    with ThreadPoolExecutor(4) as executor:
        results = list(executor.map(check, PATHS))
    print(json.dumps({"at": datetime.now(timezone.utc).isoformat(), "origin": ORIGIN,
                      "results": results}, indent=2))
    sys.exit(0 if all(item["passed"] for item in results) else 1)
