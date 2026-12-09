import pytest

from web_processor.dotnet_detection import powered_by_dotnet_for_run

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
    "hops, expected",
    [
        pytest.param([hop({"X_Powered_By": "ASP.NET"})], True, id="x-powered-by-asp-net"),
        pytest.param([hop({"X_Powered_By": "asp.net"})], True, id="x-powered-by-case-insensitive"),
        pytest.param([hop({"X_Powered_By": "PHP/8.2.1, ASP.NET"})], True, id="x-powered-by-among-others"),
        pytest.param([hop({"X_AspNet_Version": "4.0.30319"})], True, id="x-aspnet-version"),
        pytest.param([hop({"X_AspNetMvc_Version": "5.2"})], True, id="x-aspnetmvc-version"),
        pytest.param([hop({"Content_Type": "text/html"})], False, id="no-headers-of-interest"),
        pytest.param([hop({"X_Powered_By": "PHP/8.2.1"})], False, id="x-powered-by-other"),
        pytest.param([hop({"Server": "Microsoft-IIS/10.0"})], False, id="server-iis-only"),
        pytest.param([hop({"Set_Cookie": "ASP.NET_SessionId=abc"})], False, id="cookie-only"),
        pytest.param(
            [hop({"X_Powered_By": "ASP.NET"}, uri="http://login.other.example/sso")],
            False,
            id="header-on-non-own-hop",
        ),
        pytest.param(
            [hop({}, uri="http://login.other.example/sso"), hop({"X_AspNet_Version": "4.0.30319"})],
            True,
            id="own-hop-counted-next-to-non-own-hop",
        ),
        pytest.param([hop({}, error="timeout")], False, id="hop-with-error"),
    ],
)
def test_powered_by_dotnet_in_one_scan(hops, expected):
    assert powered_by_dotnet_for_run([scan(*hops)], DOMAIN) is expected


def test_header_on_https_chain_is_found():
    assert powered_by_dotnet_for_run([https_scan(hop({"X_Powered_By": "ASP.NET"}, uri=f"https://{DOMAIN}"))], DOMAIN)


def test_any_scan_showing_the_header_is_enough():
    scans = [scan(hop({"Server": "nginx"})), scan(hop({"X_AspNet_Version": "4.0.30319"}))]
    assert powered_by_dotnet_for_run(scans, DOMAIN) is True


def test_no_scans_is_false():
    assert powered_by_dotnet_for_run([], DOMAIN) is False
