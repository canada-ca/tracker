import pytest

from web_processor.dotnet_detection import dotnet_result_for_run

DOMAIN = "a.gc.ca"
URL = f"http://{DOMAIN}"


def hop(headers, uri=URL, status_code=200, error=None):
    response = None if error else {"statusCode": status_code, "headers": headers}
    return {"uri": uri, "error": error, "connection": response}


def scan(*hops):
    return {"connection_results": {"httpChainResult": {"connections": list(hops)}, "httpsChainResult": None}}


def https_scan(*hops):
    return {"connection_results": {"httpChainResult": None, "httpsChainResult": {"connections": list(hops)}}}


@pytest.mark.parametrize(
    "header_value, status",
    [
        ("4.8.4812.0", "confirmed"),
        ("4.8.4813.0", "patched"),
        ("4.8.9365.0", "confirmed"),
        ("4.8.9366.0", "patched"),
        ("4.7.4151.0", "confirmed"),
        ("4.7.4152.0", "patched"),
        ("4.6.1590.0", "suspected"),
        ("2.0.50727.8989", "confirmed"),
        ("2.0.50727.9000", "suspected"),
        ("2.0.50727.9191", "suspected"),
        ("2.0.50727.9192", "patched"),
    ],
)
def test_status_of_the_build_shown(header_value, status):
    result = dotnet_result_for_run([scan(hop({"X_Framework_Build": header_value}))], DOMAIN)
    assert result["status"] == status
    assert result["builds"] == [header_value]


@pytest.mark.parametrize(
    "build, cves",
    [
        ("4.8.4812.0", ["CVE-2026-142748"]),
        ("2.0.50727.9000", ["CVE-2026-142748"]),
        ("4.8.4813.0", []),
    ],
)
def test_cves_only_when_affected(build, cves):
    assert dotnet_result_for_run([scan(hop({"X_Framework_Build": build}))], DOMAIN)["cves"] == cves


@pytest.mark.parametrize(
    "hops, evidence",
    [
        ([hop({"X_AspNet_Version": "4.0.30319"})], ["X-AspNet-Version: 4.0.30319"]),
        ([hop({"X_AspNetMvc_Version": "5.2"})], ["X-AspNetMvc-Version: 5.2"]),
        (
            [hop({"MicrosoftSharePointTeamServices": "16.0.0.5000"})],
            ["MicrosoftSharePointTeamServices: 16.0.0.5000"],
        ),
        ([hop({"Set_Cookie": "ASP.NET_SessionId=abc; path=/; HttpOnly"})], ["ASP.NET_SessionId cookie"]),
        ([hop({"Set_Cookie": ".ASPXAUTH=abc; path=/"})], [".ASPXAUTH cookie"]),
        ([hop({"Set_Cookie": "__RequestVerificationToken=abc; path=/"})], ["__RequestVerificationToken cookie"]),
        ([hop({}, uri=f"{URL}/default.aspx")], [f"ASP.NET page answered 200: {URL}/default.aspx"]),
        ([hop({}, uri=f"{URL}/service.svc/help")], [f"ASP.NET page answered 200: {URL}/service.svc/help"]),
        ([hop({"X_Powered_By": "ASP.NET"})], ["X-Powered-By: ASP.NET"]),
        ([hop({"Server": "Microsoft-IIS/10.0"})], ["Server: Microsoft-IIS/10.0"]),
        (
            [hop({"Server": "Microsoft-IIS/10.0", "X_Powered_By": "ASP.NET"})],
            ["X-Powered-By: ASP.NET", "Server: Microsoft-IIS/10.0"],
        ),
        (
            [hop({"X_Build": "4.8.4797.0", "X_AspNet_Version": "4.0.30319"})],
            ["x-build header: 4.8.4797.0", "X-AspNet-Version: 4.0.30319"],
        ),
        ([hop({"x_aspnet_version": "4.0.30319"}, uri="http://A.GC.CA/")], ["X-AspNet-Version: 4.0.30319"]),
    ],
)
def test_dotnet_evidence(hops, evidence):
    assert dotnet_result_for_run([scan(*hops)], DOMAIN)["evidence"] == evidence


def test_strong_signal_without_a_build_is_suspected():
    result = dotnet_result_for_run([scan(hop({"Set_Cookie": "ASP.NET_SessionId=abc"}))], DOMAIN)
    assert result == {
        "status": "suspected",
        "builds": [],
        "advisories": [],
        "cves": ["CVE-2026-142748"],
        "evidence": ["ASP.NET_SessionId cookie"],
    }


def test_strong_signal_counts_even_with_aspnet_core_signs():
    result = dotnet_result_for_run(
        [scan(hop({"Server": "Kestrel", "X_AspNet_Version": "4.0.30319"}))],
        DOMAIN,
    )
    assert result["status"] == "suspected"


@pytest.mark.parametrize(
    "hops",
    [
        [hop({})],
        [hop({"Server": "Apache/2.4.52", "X_Powered_By": "PHP/8.3.36"})],
        # ASP.NET Core on IIS: IIS defaults, but the app is not .NET Framework
        [hop({"Server": "Microsoft-IIS/10.0", "X_Powered_By": "ASP.NET", "Set_Cookie": ".AspNetCore.Session=abc"})],
        [hop({"Server": "Microsoft-IIS/10.0"}), hop({"Server": "Kestrel"}, uri=f"{URL}/app")],
        [hop({}, uri=f"{URL}/default.aspx", status_code=404)],
        [hop({}, uri=f"{URL}/default.aspx", status_code=301)],
        [hop({}, uri=f"{URL}/default.aspx", error="CONNECTION_ERROR")],
        # Assembly versions and the generic runtime version are not builds
        [hop({"X_Version": "4.8.0.0"})],
        [hop({"X_Version": "4.0.30319"})],
        # A build-like number in a URL is not a build
        [hop({"Location": "https://a.gc.ca/docs/4.8.4812.0"}, status_code=302)],
        [
            hop({"Location": "https://portal.example.com/login.aspx"}, status_code=302),
            hop({"Set_Cookie": "ASP.NET_SessionId=abc"}, uri="https://portal.example.com/login.aspx"),
        ],
    ],
)
def test_no_dotnet_seen(hops):
    assert dotnet_result_for_run([scan(*hops)], DOMAIN) is None


def test_worst_ip_in_the_run_decides():
    scans = [
        scan(hop({"Set_Cookie": "ASP.NET_SessionId=abc"})),
        https_scan(hop({"X_Build": "4.8.4813.0"}, uri=f"https://{DOMAIN}")),
        scan(hop({"X_Build": "4.8.4797.0", "X_AspNet_Version": "4.0.30319"})),
        {"connection_results": None},
    ]

    assert dotnet_result_for_run(scans, DOMAIN) == {
        "status": "confirmed",
        "builds": ["4.8.4797.0"],
        "advisories": [],
        "cves": ["CVE-2026-142748"],
        "evidence": ["x-build header: 4.8.4797.0", "X-AspNet-Version: 4.0.30319"],
    }


def test_build_beats_signals_for_the_same_status():
    scans = [
        scan(hop({"Server": "Microsoft-IIS/10.0"})),
        scan(hop({"X_Build": "4.6.1590.0"})),
    ]
    assert dotnet_result_for_run(scans, DOMAIN)["builds"] == ["4.6.1590.0"]


def test_patched_ip_does_not_hide_a_suspected_one():
    scans = [
        scan(hop({"X_Build": "4.8.9366.0"})),
        scan(hop({"X_Powered_By": "ASP.NET"})),
    ]
    assert dotnet_result_for_run(scans, DOMAIN)["status"] == "suspected"


def test_no_scans():
    assert dotnet_result_for_run([], DOMAIN) is None
