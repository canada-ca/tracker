from urllib.parse import urlsplit


def own_hops(connection_results, domain_name):
    """The responses a web scan got from the domain's own host, with header names restored.

    The processor stores header names with "-" turned into "_" (X-Powered-By becomes X_Powered_By), so each name is
    put back and lowercased. Hops on other hosts, such as a redirect to a shared login portal, are left out so that
    they are not counted against the domain.
    """
    hops = []
    for chain in ("httpChainResult", "httpsChainResult"):
        for request in ((connection_results or {}).get(chain) or {}).get("connections") or []:
            uri = request.get("uri") or ""
            if urlsplit(uri).hostname != domain_name.lower():
                continue
            response = request.get("connection") or {}
            headers = response.get("headers") or {}
            hops.append(
                {
                    "uri": uri,
                    "error": request.get("error"),
                    "status_code": response.get("statusCode"),
                    "headers": {name.replace("_", "-").lower(): str(value) for name, value in headers.items()},
                }
            )
    return hops
