# Releases

Tracker uses trunk-based development. `master` is the single source of truth, and every change merges there first. Production moves forward in releases, not on every merge.

| Cluster        | Follows                       | Moves when                          |
| -------------- | ----------------------------- | ----------------------------------- |
| **staging**    | `master`                      | Every merge (continuous deployment) |
| **production** | Highest `vX.Y.Z` git tag      | A release or hotfix is tagged       |
| gke (legacy)   | `master`                      | Every merge (to be retired)         |

Flux image automation still writes new `master-*` image tags into the shared bases on `master`, the same as before. A release tag freezes everything production runs at one commit: manifests, image tags, infrastructure and the `database-migration` init container. That commit is exactly what staging ran.

Production's Flux Kustomizations read from the `tracker-release` GitRepository (`k8s/clusters/continuous-deployment/production/release-source.yaml`) with `ref.semver: ">=0.0.0"`. **Pushing a higher tag is a deployment.**

All release work goes through `scripts/release/release.sh`. It checks the safety rules below, so don't create `v*` tags by hand.

## Versions

`vN.I.H`:

- **N, milestone.** `vN.0.0` is the release that completes roadmap milestone MN (`ctem-deliverables/ROADMAP.md`).
- **I, interim.** `vN.I.0` (I ≥ 1) is a release cut from `master` after MN, while M(N+1) is still in progress. Use it to ship finished, soaked work early, rather than holding everything for one large release.
- **H, hotfix.** `vN.I.H` (H ≥ 1) is a fix on top of `vN.I.0`, from branch `release/vN.I`.

M0 is the exception: `v0.0.0` is the cutover baseline (what production already runs), and the rest of M0 ships as `v0.x.0` interim releases.

## Day to day

Merge to `master` as usual. Staging deploys within minutes. Nothing reaches production.

```bash
scripts/release/release.sh status     # what prod runs and what's waiting on master
```

## Cut a milestone or interim release

1. Confirm staging is healthy on the commit you want, using the promotion checks in CTEM plan 0.16.
2. Cut the release:

   ```bash
   export STAGING_KUBE_CONTEXT=<staging context>   # optional; releases exactly what staging runs
   scripts/release/release.sh cut milestone 1      # -> v1.0.0
   scripts/release/release.sh cut interim          # -> v1.1.0, v1.2.0, ...
   # or pin the commit: --from <sha>
   ```

3. Publish GitHub release notes for the tag. Flag any database migrations.

The script refuses if the commit isn't on `master`, hasn't reached staging (when `STAGING_KUBE_CONTEXT` is set), is older than the current release, or is missing a hotfix that production already has.

## Hotfix

A hotfix reaches all environments without releasing the other work waiting on `master`.

1. **Fix on master first.** Open a PR and merge it as usual. Staging gets it right away; check it there.
2. **Cherry-pick it onto the release branch:**

   ```bash
   scripts/release/release.sh hotfix <master-sha> [<master-sha>...]
   ```

   This creates or updates `release/vN.I` from the tag production runs, cherry-picks with `-x`, and pushes. Cloud Build builds images for the changed services, tagged `release-vN-I-<sha>-<time>`. Master's image policies match only `master-*` tags, so staging ignores these builds.
3. **Pin the new images** once the builds are green. Skip this step if the fix is manifest-only.

   ```bash
   scripts/release/release.sh pin            # or: pin api-js frontend
   ```

   This needs `gcloud` access to Artifact Registry. It commits the new image tags to `release/vN.I` with `[ci skip]`.
4. **Release it:**

   ```bash
   scripts/release/release.sh tag            # -> vN.I.(H+1)
   ```

`tag` refuses commits on the release branch that aren't cherry-picked from `master`. That guarantees the next release from `master` can't silently undo a hotfix. In a real emergency, `ALLOW_UNMERGED=1` overrides the check. Land the same change on `master` straight after; otherwise the next `cut` refuses until you do.

## Roll back

```bash
scripts/release/release.sh rollback v1.1.0
```

This restores `k8s/apps`, `k8s/jobs` and `k8s/infrastructure` from the old tag onto the current release branch, commits, and tags the next hotfix version. Flux only deploys upward, so a rollback is always a new, higher tag.

**Database migrations are not reversed.** Migrations must stay backward compatible with the previous release's code.

To stop production changing while you work something out:

```bash
flux --context <prod> suspend kustomization apps jobs infrastructure
flux --context <prod> resume kustomization apps jobs infrastructure
```

## Maintenance page

The **Set/Remove Maintenance Page** workflow commits the toggle to `master`. For `production`, it also ships the toggle as a hotfix release (`hotfix` + `tag`), so the page changes within minutes without releasing anything else.

## Guarding the tag range

Flux deploys the highest tag it can read as semver, including loose forms like `2.1615` or `v3`. `release.sh` refuses to run if such a tag outranks the release tags. Protect the range in GitHub:

- **Tag ruleset** on `v*` and `[0-9]*`: only release managers, plus the account behind `TRACKER_SUIVI_WRITE_REPO_PAT` (used by the maintenance workflow), can create tags. No one can update or delete them.
- **Branch ruleset** on `release/**`: same actors can push. Block force-pushes and deletion.

## One-time setup

1. Delete or rename the legacy tag `2.1615`: `git push origin :refs/tags/2.1615`. Flux would read it as 2.1615.0 and deploy it.
2. Add Cloud Build triggers for branch `^release/.*$` next to each service's `master` trigger. The build files already push images for `master` and `release/*`.
3. Add the GitHub rulesets above.
4. Cut over:

   ```bash
   scripts/release/release.sh init                      # tags v0.0.0 = what prod runs now (master HEAD)
   kustomize build k8s/clusters/continuous-deployment/production | kubectl --context <prod> apply -f -
   flux --context <prod> get sources git tracker-release   # Ready, revision v0.0.0@sha1:...
   ```

   Cut `v0.0.0` before applying, so `tracker-release` has something to serve. The old `tracker` GitRepository stays on the cluster for image automation, if it runs there.
