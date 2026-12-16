import random
import time

from arango import DocumentRevisionError, DocumentUpdateError

CONFLICT = 1200
DOCUMENT_NOT_FOUND = 1202


def update_domain(db, domain_key, build_patch):
    domains = db.collection("domains")
    attempt = 0
    while True:
        domain = domains.get(domain_key)
        if domain is None:
            return
        patch = build_patch(domain)
        try:
            domains.update(
                {**patch, "_key": domain_key, "_rev": domain["_rev"]},
                check_rev=True,
                silent=True,
            )
            return
        except DocumentRevisionError:
            pass
        except DocumentUpdateError as e:
            if e.error_code == DOCUMENT_NOT_FOUND:
                return
            if e.error_code != CONFLICT:
                raise
        attempt += 1
        time.sleep(random.uniform(0, min(1.0, 0.05 * 2**attempt)))
