import re
from urllib.parse import urlsplit

from web_processor.response_hops import own_hops

CVE_2026_142748 = {
    "id": "CVE-2026-142748",
    "cves": ["CVE-2026-142748"],
    # No Cyber Centre advisory has been issued for this CVE yet. Add its ID here once one is.
    "advisories": [],
}

CONFIRMED = "confirmed"
SUSPECTED = "suspected"
PATCHED = "patched"
WORST_STATUS_FIRST = [CONFIRMED, SUSPECTED, PATCHED]

# A full .NET Framework build: 2.0.50727.<rev> (3.5) or 4.6/4.7/4.8.<build>.<rev>.
# X-AspNet-Version shows only 4.0.30319 or 2.0.50727, which this deliberately does not match.
FRAMEWORK_BUILD_RE = re.compile(r"(?<![0-9.])(?:2\.0\.50727\.(\d+)|4\.([678])\.(\d+)\.\d+)(?![0-9])")
FRAMEWORK_PAGE_RE = re.compile(r"\.(aspx|asmx|ashx|axd|svc)(/|$)", re.IGNORECASE)
# Headers that carry URLs, where a number that looks like a build is not one.
URL_HEADERS = {"location", "content-location", "link", "refresh"}


def classify_build(build):
    """Compare a disclosed build with the fixed builds in the CVE record."""
    if build["line"] == "3.5":
        # 3.5 is fixed in 2.0.50727.8990, .9077 or .9192 depending on the OS, which a web scan cannot see.
        if build["number"] >= 9192:
            return PATCHED
        if build["number"] < 8990:
            return CONFIRMED
        return SUSPECTED
    if build["line"] == "4.6":
        # 4.6.2 is fixed by moving to 4.7.4152, so a 4.6 build tells nothing about the patch level.
        return SUSPECTED
    if build["line"] == "4.7":
        return PATCHED if build["number"] >= 4152 else CONFIRMED
    if build["number"] >= 9000:
        # 4.8.1 builds are numbered from 9000.
        return PATCHED if build["number"] >= 9366 else CONFIRMED
    return PATCHED if build["number"] >= 4813 else CONFIRMED


def framework_builds_shown(headers):
    builds = []
    for name, value in headers.items():
        if name in URL_HEADERS:
            continue
        for match in FRAMEWORK_BUILD_RE.finditer(value):
            rev_35, minor, build_4x = match.groups()
            number = int(rev_35 if rev_35 is not None else build_4x)
            if number < 1000:
                # Assembly versions such as 4.8.0.0 are not builds.
                continue
            builds.append(
                {
                    "shown": match.group(0),
                    "line": "3.5" if rev_35 is not None else f"4.{minor}",
                    "number": number,
                    "label": f"{name} header: {match.group(0)}",
                }
            )
    return builds


def framework_page_answered(hop):
    if hop["error"] or hop["status_code"] is None or not 200 <= hop["status_code"] < 300:
        return False
    return bool(FRAMEWORK_PAGE_RE.search(urlsplit(hop["uri"]).path))


def strong_signals(hop):
    """Signs that only ASP.NET on .NET Framework gives."""
    headers = hop["headers"]
    cookies = headers.get("set-cookie", "").lower()
    signs = []
    if "x-aspnet-version" in headers:
        signs.append(f"X-AspNet-Version: {headers['x-aspnet-version']}")
    if "x-aspnetmvc-version" in headers:
        signs.append(f"X-AspNetMvc-Version: {headers['x-aspnetmvc-version']}")
    if "microsoftsharepointteamservices" in headers:
        signs.append(f"MicrosoftSharePointTeamServices: {headers['microsoftsharepointteamservices']}")
    if "asp.net_sessionid" in cookies:
        signs.append("ASP.NET_SessionId cookie")
    if ".aspxauth" in cookies:
        signs.append(".ASPXAUTH cookie")
    if "__requestverificationtoken" in cookies:
        signs.append("__RequestVerificationToken cookie")
    if framework_page_answered(hop):
        signs.append(f"ASP.NET page answered {hop['status_code']}: {hop['uri']}")
    return signs


def weak_signals(hop):
    """Signs IIS gives by default, including for ASP.NET Core apps."""
    headers = hop["headers"]
    powered_by = headers.get("x-powered-by", "")
    server = headers.get("server", "")
    signs = []
    if "asp.net" in powered_by.lower():
        signs.append(f"X-Powered-By: {powered_by}")
    if "microsoft-iis" in server.lower():
        signs.append(f"Server: {server}")
    return signs


def core_signals(hop):
    """Signs of ASP.NET Core, which this CVE does not affect."""
    headers = hop["headers"]
    return ".aspnetcore." in headers.get("set-cookie", "").lower() or "kestrel" in headers.get("server", "").lower()


def ip_result(connection_results, domain_name):
    hops = own_hops(connection_results, domain_name)
    builds = [build for hop in hops for build in framework_builds_shown(hop["headers"])]
    strong = [sign for hop in hops for sign in strong_signals(hop)]
    weak = [sign for hop in hops for sign in weak_signals(hop)]
    core = any(core_signals(hop) for hop in hops)

    if builds:
        verdicts = [classify_build(build) for build in builds]
        status = min(verdicts, key=WORST_STATUS_FIRST.index)
    elif strong or (weak and not core):
        status = SUSPECTED
    else:
        return None

    return {
        "status": status,
        "builds": list(dict.fromkeys(build["shown"] for build in builds)),
        "evidence": list(dict.fromkeys([build["label"] for build in builds] + strong + weak)),
    }


def dotnet_result_for_run(completed_web_scans, domain_name):
    ip_results = [ip_result(scan["connection_results"], domain_name) for scan in completed_web_scans]
    ip_results = [result for result in ip_results if result]
    if not ip_results:
        return None
    # The worst IP decides. Between IPs with the same status, prefer one that showed a build.
    deciding = min(
        ip_results,
        key=lambda result: (WORST_STATUS_FIRST.index(result["status"]), 0 if result["builds"] else 1),
    )
    affected = deciding["status"] in (CONFIRMED, SUSPECTED)
    return {
        "status": deciding["status"],
        "builds": deciding["builds"],
        "advisories": CVE_2026_142748["advisories"] if affected else [],
        "cves": CVE_2026_142748["cves"] if affected else [],
        "evidence": deciding["evidence"],
    }
