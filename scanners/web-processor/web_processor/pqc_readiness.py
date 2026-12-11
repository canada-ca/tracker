READY = "ready"
PARTIAL = "partial"
NOT_READY = "not_ready"


def pqc_readiness_for_run(completed_web_scans):
    """Whether the domain's IPs support post-quantum key exchange. IPs where it couldn't be checked are skipped."""
    results = [
        (scan["tls_result"] or {}).get("supportsPostQuantumKeyExchange")
        for scan in completed_web_scans
    ]
    results = [result for result in results if result is not None]
    if not results:
        return None
    if all(results):
        return READY
    if any(results):
        return PARTIAL
    return NOT_READY
