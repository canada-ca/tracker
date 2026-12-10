import pytest

from web_processor.pqc_readiness import pqc_readiness_for_run


def scan(supports_pq):
    return {"tls_result": {"supportsPostQuantumKeyExchange": supports_pq}}


@pytest.mark.parametrize(
    "scans, expected",
    [
        pytest.param([scan(True), scan(True)], "ready", id="all-ips-support-pq"),
        pytest.param([scan(True), scan(False)], "partial", id="some-ips-support-pq"),
        pytest.param([scan(False), scan(False)], "not_ready", id="no-ips-support-pq"),
        pytest.param([scan(True), scan(None), {"tls_result": None}], "ready", id="unchecked-ips-skipped"),
        pytest.param([scan(None)], None, id="nothing-checked"),
        pytest.param([], None, id="no-scans"),
    ],
)
def test_pqc_readiness_for_run(scans, expected):
    assert pqc_readiness_for_run(scans) == expected
