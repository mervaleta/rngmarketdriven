#!/usr/bin/env python3
"""Check that anonymous requests are denied for the whole Studio tree."""
import urllib.request, urllib.error, time
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None
opener = urllib.request.build_opener(NoRedirect())
paths = ["", "index.php", "index.html", "glosario/index.php?f=corpino", "ropero/", "servicios/", "recursos/looks/index.php", "minijuegos/ara-fashion/", "minijuegos/style-lab/engine/editor/index.html", "cuenta/index.php", "assets/shared.css", "assets/art/recursos.svg", "assets/looks/balletcore.jpg", "glosario/image.php?f=corpino&i=0", "includes/portal.html", "private/probe.txt"]
def test():
    failures=[]
    for path in paths:
        sep="&" if "?" in path else "?"
        req=urllib.request.Request("https://rngmarketdriven.com/cross/"+path+sep+"lockcheck="+str(time.time_ns()),headers={"Cache-Control":"no-cache","User-Agent":"StudioLockCheck/1.0"})
        try:
            with opener.open(req,timeout=15) as response: code=response.status
        except urllib.error.HTTPError as e: code=e.code
        except Exception as e: code=type(e).__name__
        print(repr(path), code, flush=True)
        if code not in (401,403): failures.append(path)
    return failures
for attempt in range(3):
    failures=test()
    if not failures:break
    if attempt<2:time.sleep(10)
else:raise SystemExit("Public denial not verified: "+repr(failures))
