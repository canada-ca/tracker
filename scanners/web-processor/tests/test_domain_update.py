import os
import threading

import pytest
from arango import ArangoClient

from web_processor.domain_update import update_domain

DB_URL = os.getenv("DB_URL", "http://localhost:8530")
DB_USER = os.getenv("DB_USER", "root")
DB_PASS = os.getenv("DB_PASS", "test")


def stripped(doc):
    return {k: v for k, v in doc.items() if k not in ("_id", "_rev")}


@pytest.fixture
def db():
    client = ArangoClient(hosts=DB_URL)
    sys_db = client.db("_system", username=DB_USER, password=DB_PASS)
    db_name = "test_domain_update"
    if sys_db.has_database(db_name):
        sys_db.delete_database(db_name)
    sys_db.create_database(db_name)
    db = client.db(db_name, username=DB_USER, password=DB_PASS)
    db.create_collection("domains")
    yield db
    sys_db.delete_database(db_name)


def test_patch_leaves_unowned_fields_alone(db):
    db.collection("domains").insert(
        {
            "_key": "1",
            "domain": "a.gc.ca",
            "archived": False,
            "status": {"dmarc": "pass", "https": "fail"},
            "negativeTags": {"dns": ["dmarc1"], "web": ["https1"]},
        }
    )

    update_domain(
        db,
        "1",
        lambda current: {
            "status": {"https": "pass"},
            "negativeTags": {"web": []},
        },
    )

    assert stripped(db.collection("domains").get("1")) == {
        "_key": "1",
        "domain": "a.gc.ca",
        "archived": False,
        "status": {"dmarc": "pass", "https": "pass"},
        "negativeTags": {"dns": ["dmarc1"], "web": []},
    }


def test_concurrent_write_forces_rebuild_from_fresh_state(db):
    domains = db.collection("domains")
    domains.insert({"_key": "1", "domain": "a.gc.ca", "archived": False, "count": 0})
    seen = []

    def build_patch(current):
        seen.append(current["count"])
        if len(seen) == 1:
            domains.update({"_key": "1", "archived": True, "count": 1})
        return {"count": current["count"] + 10}

    update_domain(db, "1", build_patch)

    assert {"seen": seen, "doc": stripped(domains.get("1"))} == {
        "seen": [0, 1],
        "doc": {"_key": "1", "domain": "a.gc.ca", "archived": True, "count": 11},
    }


def test_parallel_increments_are_not_lost(db):
    domains = db.collection("domains")
    domains.insert({"_key": "1", "domain": "a.gc.ca", "count": 0})

    def increment():
        for _ in range(20):
            update_domain(db, "1", lambda current: {"count": current["count"] + 1})

    threads = [threading.Thread(target=increment) for _ in range(4)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert stripped(domains.get("1")) == {"_key": "1", "domain": "a.gc.ca", "count": 80}


def test_removed_domain_is_skipped(db):
    domains = db.collection("domains")
    domains.insert({"_key": "1", "domain": "a.gc.ca"})

    def build_patch(current):
        domains.delete("1")
        return {"status": {"https": "pass"}}

    update_domain(db, "1", build_patch)

    assert domains.get("1") is None


def test_missing_domain_is_skipped(db):
    calls = []

    update_domain(db, "missing", lambda current: calls.append(current) or {})

    assert calls == []
