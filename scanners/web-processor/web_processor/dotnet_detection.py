from web_processor.response_hops import own_hops

ASPNET_VERSION_HEADERS = ("x-aspnet-version", "x-aspnetmvc-version")


def hop_is_powered_by_dotnet(hop):
    """A hop is powered by .NET Framework when a response header says so. Cookies, pages and Server are not used."""
    headers = hop["headers"]
    if "asp.net" in headers.get("x-powered-by", "").lower():
        return True
    return any(name in headers for name in ASPNET_VERSION_HEADERS)


def powered_by_dotnet_for_run(completed_web_scans, domain_name):
    """True when any web scan shows a .NET Framework header on a hop from the domain's own host."""
    return any(
        hop_is_powered_by_dotnet(hop)
        for scan in completed_web_scans
        for hop in own_hops(scan["connection_results"], domain_name)
    )
