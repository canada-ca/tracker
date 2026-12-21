#!/usr/bin/env bash
# Cut production releases, hotfixes and rollbacks. See k8s/RELEASES.md.
#
# Staging follows master. Production follows the highest vX.Y.Z tag
# (k8s/clusters/continuous-deployment/production/release-source.yaml), so the
# only way to change production is to push a new, higher tag. This script is
# the one place that decides what that tag is and what it points at.
#
#   release.sh status
#   release.sh init                      [--from <commit>]   first tag, v0.0.0
#   release.sh cut milestone <N>         [--from <commit>]   vN.0.0
#   release.sh cut interim               [--from <commit>]   vX.(Y+1).0
#   release.sh hotfix <master-commit>...                     cherry-pick onto release/vX.Y
#   release.sh pin [image...]                                pin images built on release/vX.Y
#   release.sh tag                                           tag release/vX.Y as vX.Y.(Z+1)
#   release.sh rollback <vX.Y.Z>                             re-release an older tag's manifests
#
# Options: --yes skips confirmation prompts.
# Environment:
#   RELEASE_REMOTE         git remote to use (default: origin)
#   STAGING_KUBE_CONTEXT   kubectl context for staging; when set, `cut` and
#                          `init` default --from to the commit staging runs
#   PROD_KUBE_CONTEXT      kubectl context for production; `status` reports it
#   ALLOW_UNMERGED=1       let `tag` release commits that aren't on master
#   GCLOUD                 gcloud binary (default: gcloud)

set -euo pipefail

REMOTE=${RELEASE_REMOTE:-origin}
GCLOUD=${GCLOUD:-gcloud}
# Prod's Flux Kustomizations reconcile only these paths (continuous-deployment/production).
PROD_PATHS=(k8s/apps k8s/jobs k8s/infrastructure)
PIN_SUBJECT='[ci skip] release: pin images'
ROLLBACK_SUBJECT='release: roll back production manifests to'
STRICT_RE='^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'
# Tags Flux's semver parser (Masterminds, lenient) treats as a release in ">=0.0.0":
# optional v, 1-3 numeric parts, no pre-release suffix.
FLUX_RE='^v?[0-9]+(\.[0-9]+)?(\.[0-9]+)?(\+[0-9A-Za-z.-]+)?$'

ASSUME_YES=0
FROM=''

die() { printf 'error: %s\n' "$*" >&2; exit 1; }
info() { printf '%s\n' "$*" >&2; }
confirm() {
  [[ $ASSUME_YES == 1 ]] && return 0
  local reply
  read -r -p "$1 [y/N] " reply
  [[ $reply == [yY] || $reply == [yY][eE][sS] ]] || die "aborted"
}

((BASH_VERSINFO[0] >= 4)) || die "needs bash 4 or newer (macOS: brew install bash)"

usage() { sed -n '2,/^set -euo/{/^set -euo/d;s/^# \{0,1\}//;p}' "$0"; exit "${1:-0}"; }

# --- git helpers -------------------------------------------------------------

fetch() { git fetch --quiet --tags "$REMOTE" || die "git fetch $REMOTE failed"; }

require_clean() {
  git diff --quiet && git diff --cached --quiet || die "working tree has uncommitted changes"
}

commit_of() { git rev-parse --verify --quiet "$1^{commit}" || die "not a commit: $1"; }

is_ancestor() { git merge-base --is-ancestor "$1" "$2"; }

master() { echo "refs/remotes/$REMOTE/master"; }

remote_branch_exists() { git rev-parse --verify --quiet "refs/remotes/$REMOTE/$1" >/dev/null; }

# Tags as they exist on the remote, which is what Flux sees.
remote_tags() {
  git ls-remote --tags --refs "$REMOTE" | awk '{sub("refs/tags/", "", $2); print $2}'
}

# Normalise a Flux-parseable tag to X.Y.Z for sorting.
semver_key() {
  local t=${1#v}
  t=${t%%+*}
  local IFS=.
  read -r a b c <<<"$t"
  printf '%d.%d.%d\n' "${a:-0}" "${b:-0}" "${c:-0}"
}

# Highest tag Flux would deploy. Dies if it isn't a strict vX.Y.Z we made,
# because then production is about to run something unexpected.
latest_tag() {
  local keyed top t
  keyed=$(remote_tags | while read -r t; do
    if [[ $t =~ $FLUX_RE ]]; then printf '%s %s\n' "$(semver_key "$t")" "$t"; fi
  done | sort -V)
  [[ -n $keyed ]] || return 0
  top=$(tail -1 <<<"$keyed" | cut -d' ' -f1)
  # All tags at the top version (v1.2.0 and 1.2.0 would tie in Flux).
  local -a tops
  mapfile -t tops < <(awk -v k="$top" '$1 == k {print $2}' <<<"$keyed")
  for t in "${tops[@]}"; do
    [[ $t =~ $STRICT_RE ]] || die "remote tag '$t' parses as semver $top and outranks or ties every release tag; Flux would deploy it to production. Delete or rename it: git push $REMOTE :refs/tags/$t"
  done
  ((${#tops[@]} == 1)) || die "tags ${tops[*]} tie at $top; delete all but one"
  echo "${tops[0]}"
}

require_latest_tag() {
  local t
  t=$(latest_tag)
  [[ -n $t ]] || die "no release tags yet; run '$0 init' first"
  echo "$t"
}

parse_version() { # vX.Y.Z -> "X Y Z"
  [[ $1 =~ $STRICT_RE ]] || die "not a release version: $1"
  echo "${BASH_REMATCH[1]} ${BASH_REMATCH[2]} ${BASH_REMATCH[3]}"
}

# The master commit a release tag was cut from (itself, or where its release branch forked).
master_base_of() { git merge-base "$1^{commit}" "$(master)"; }

staging_revision() {
  [[ -n ${STAGING_KUBE_CONTEXT:-} ]] || return 0
  local rev
  rev=$(kubectl --context "$STAGING_KUBE_CONTEXT" -n flux-system get kustomization apps \
    -o jsonpath='{.status.lastAppliedRevision}') || die "could not read staging's Flux revision"
  # Format: master@sha1:<sha>
  echo "${rev##*:}"
}

create_and_push_tag() { # tag commit message
  git tag -a "$1" "$2" -m "$3"
  git push --quiet "$REMOTE" "refs/tags/$1" || { git tag -d "$1" >/dev/null; die "failed to push tag $1"; }
  info "Pushed $1 -> $(git rev-parse --short "$2"). Flux on production will pick it up within a minute."
  info "Watch it: flux --context <prod> get sources git tracker-release && flux --context <prod> get kustomizations"
}

shortlog() { # range
  git log --no-merges --format='  %h %s (%an)' "$1" | grep -vF '[ci skip]' || true
}

# --- release branches --------------------------------------------------------

branch_for() { # vX.Y.Z -> release/vX.Y
  [[ $1 =~ $STRICT_RE ]] || die "not a release version: $1"
  echo "release/v${BASH_REMATCH[1]}.${BASH_REMATCH[2]}"
}

# Check out release/vX.Y for the newest tag, creating it from the tag if needed.
checkout_release_branch() {
  local latest=$1 branch start
  branch=$(branch_for "$latest")
  if remote_branch_exists "$branch"; then
    start="refs/remotes/$REMOTE/$branch"
    is_ancestor "$latest" "$start" ||
      die "$REMOTE/$branch doesn't contain $latest (the version production runs); fix the branch before hotfixing"
  else
    start="refs/tags/$latest"
  fi
  if git rev-parse --verify --quiet "refs/heads/$branch" >/dev/null; then
    is_ancestor "refs/heads/$branch" "$start" ||
      die "local $branch has commits that aren't on $REMOTE; push or delete it first"
  fi
  git switch --quiet -C "$branch" "$start"
  echo "$branch"
}

# On a release branch that matches the remote and the newest tag. Echoes "branch latest".
require_on_release_branch() {
  local branch latest
  branch=$(git symbolic-ref --quiet --short HEAD) || die "not on a branch"
  [[ $branch == release/v* ]] || die "not on a release branch (on $branch)"
  latest=$(require_latest_tag)
  [[ $(branch_for "$latest") == "$branch" ]] ||
    die "production runs $latest, so hotfixes go on $(branch_for "$latest"), not $branch; rerun '$0 hotfix'"
  remote_branch_exists "$branch" || die "$branch isn't pushed to $REMOTE"
  [[ $(git rev-parse HEAD) == $(git rev-parse "refs/remotes/$REMOTE/$branch") ]] ||
    die "$branch differs from $REMOTE/$branch; push or pull first"
  is_ancestor "$latest" HEAD || die "$branch doesn't contain $latest"
  echo "$branch $latest"
}

# --- commands ----------------------------------------------------------------

cmd_status() {
  fetch
  local latest base n rev
  latest=$(latest_tag)
  if [[ -z $latest ]]; then
    info "No release tags yet. Production's tracker-release source has nothing to deploy; run '$0 init'."
    return 0
  fi
  printf 'Production release:  %s  (%s, %s)\n' "$latest" \
    "$(git rev-parse --short "$latest^{commit}")" "$(git log -1 --format=%cs "$latest^{commit}")"
  if [[ -n ${PROD_KUBE_CONTEXT:-} ]]; then
    rev=$(kubectl --context "$PROD_KUBE_CONTEXT" -n flux-system get gitrepository tracker-release \
      -o jsonpath='{.status.artifact.revision}' 2>/dev/null || echo unknown)
    printf 'Production Flux:     %s\n' "$rev"
  fi
  if [[ -n ${STAGING_KUBE_CONTEXT:-} ]]; then
    printf 'Staging runs:        master@%s\n' "$(git rev-parse --short "$(staging_revision)")"
  fi
  local branch
  branch=$(branch_for "$latest")
  if remote_branch_exists "$branch"; then
    n=$(git rev-list --count "$latest..refs/remotes/$REMOTE/$branch")
    printf 'Hotfix branch:       %s (%s commit(s) not yet tagged)\n' "$branch" "$n"
  fi
  base=$(master_base_of "$latest")
  n=$(git rev-list --count --no-merges "$base..$(master)" --invert-grep --grep='\[ci skip\]')
  printf 'Unreleased on master: %s commit(s)\n' "$n"
  shortlog "$base..$(master)" | head -20
}

resolve_from() { # echoes the commit to release
  local from staged
  staged=$(staging_revision)
  if [[ -n $FROM ]]; then
    from=$(commit_of "$FROM")
  elif [[ -n $staged ]]; then
    from=$staged
    info "Releasing the commit staging runs: $(git rev-parse --short "$from")"
  else
    from=$(commit_of "$(master)")
    info "Releasing $REMOTE/master ($(git rev-parse --short "$from")). Make sure staging has run it;"
    info "set STAGING_KUBE_CONTEXT to release exactly what staging runs."
  fi
  is_ancestor "$from" "$(master)" || die "$(git rev-parse --short "$from") isn't on $REMOTE/master"
  if [[ -n $staged ]]; then
    is_ancestor "$from" "$staged" || die "$(git rev-parse --short "$from") hasn't reached staging yet"
  fi
  echo "$from"
}

cmd_init() {
  fetch
  [[ -z $(latest_tag) ]] || die "release tags already exist; use '$0 cut'"
  local from
  from=$(resolve_from)
  info "Creating v0.0.0 at $(git log -1 --format='%h %s' "$from")"
  info "This is the cutover baseline: production should already be running this commit."
  confirm "Tag and push v0.0.0?"
  create_and_push_tag v0.0.0 "$from" "Release v0.0.0: cutover baseline (production follows release tags from here)"
}

# Release-branch commits in <range> whose change isn't in <commit>: not a pin or
# rollback, not cherry-picked from an ancestor, and no equal patch (git cherry).
missing_hotfixes() { # range commit
  local c subject src
  local -A upstream=()
  while read -r mark c; do [[ $mark == - ]] && upstream[$c]=1; done \
    < <(git cherry "$2" "${1#*..}" "${1%%..*}")
  while read -r c; do
    [[ -n $c ]] || continue
    subject=$(git log -1 --format=%s "$c")
    [[ $subject == "$PIN_SUBJECT"* || $subject == "$ROLLBACK_SUBJECT"* ]] && continue
    [[ -n ${upstream[$c]:-} ]] && continue
    src=$(cherry_source "$c")
    [[ -n $src ]] && is_ancestor "$src" "$2" && continue
    echo "  $(git log -1 --format='%h %s' "$c")"
  done < <(git rev-list --no-merges "$1")
}

cherry_source() { git log -1 --format=%B "$1" | sed -n 's/.*cherry picked from commit \([0-9a-f]\{7,\}\).*/\1/p' | tail -1; }

cmd_cut() {
  local kind=${1:-} n=${2:-}
  [[ $kind == milestone || $kind == interim ]] || die "usage: $0 cut milestone <N> | cut interim"
  fetch
  local latest out v from base new title
  latest=$(require_latest_tag)
  out=$(parse_version "$latest")
  read -r -a v <<<"$out"
  if [[ $kind == milestone ]]; then
    [[ $n =~ ^[0-9]+$ ]] || die "usage: $0 cut milestone <N>  (N is the roadmap milestone, e.g. 1 for M1)"
    ((n > v[0])) || die "milestone $n would be v$n.0.0, which isn't above $latest"
    new="v$n.0.0" title="Release $new: milestone M$n"
  else
    new="v${v[0]}.$((v[1] + 1)).0" title="Release $new: interim release after M${v[0]}"
  fi
  from=$(resolve_from)
  base=$(master_base_of "$latest")
  is_ancestor "$base" "$from" || die "$(git rev-parse --short "$from") is older than $latest; use '$0 rollback' to go back"
  [[ $(git rev-parse "$from") != "$base" ]] || die "nothing new on master since $latest"
  # Every hotfix shipped since the last release must be in this commit, or this release drops it.
  local missing
  missing=$(missing_hotfixes "$base..$latest^{commit}" "$from")
  [[ -z $missing ]] || die "$(printf 'these commits in %s are not in %s, so releasing it would undo them:\n%s\nLand them on master first' "$latest" "$(git rev-parse --short "$from")" "$missing")"
  info "$title"
  info "From $(git log -1 --format='%h %s (%cs)' "$from"). Changes since $latest:"
  shortlog "$base..$from" >&2
  confirm "Tag and push $new?"
  create_and_push_tag "$new" "$from" "$(printf '%s\n\n%s\n' "$title" "$(shortlog "$base..$from")")"
}

cmd_hotfix() {
  (($#)) || die "usage: $0 hotfix <master-commit>...  (merge the fix to master first)"
  require_clean
  fetch
  local latest branch c sha picks=()
  latest=$(require_latest_tag)
  for c in "$@"; do
    sha=$(commit_of "$c")
    is_ancestor "$sha" "$(master)" || die "$c isn't on $REMOTE/master; merge the fix to master first"
    picks+=("$sha")
  done
  branch=$(checkout_release_branch "$latest")
  info "On $branch (production runs $latest)."
  # Oldest first, so dependent fixes apply in order.
  while read -r sha; do
    if git log --format=%B "$latest^{commit}..HEAD" | grep -qF "cherry picked from commit $sha"; then
      info "Already on $branch: $(git log -1 --format='%h %s' "$sha")"
      continue
    fi
    info "Cherry-picking $(git log -1 --format='%h %s' "$sha")"
    local mainline=()
    (($(git rev-list --parents -n1 "$sha" | wc -w) > 2)) && mainline=(-m 1)
    git cherry-pick -x "${mainline[@]}" "$sha" ||
      die "$(printf 'cherry-pick conflicted. Resolve it, run git cherry-pick --continue, then\n  git push %s %s\nand carry on with %s pin / %s tag' "$REMOTE" "$branch" "$0" "$0")"
  done < <(git rev-list --no-walk=sorted --reverse "${picks[@]}")
  if [[ $(git rev-parse HEAD) == $(git rev-parse --verify --quiet "refs/remotes/$REMOTE/$branch" || echo none) ]]; then
    info "Nothing new to push."
  else
    git push --quiet -u "$REMOTE" "$branch"
    info "Pushed $branch. Cloud Build now builds images for changed services, tagged $(slug "$branch")-<sha>-<time>."
  fi
  info "Next: when the builds finish, '$0 pin' (skip if the fix is manifest-only), then '$0 tag'."
}

slug() { echo "$1" | sed 's/[^a-zA-Z0-9]/-/g'; }

cmd_pin() {
  require_clean
  fetch
  local branch latest s out
  out=$(require_on_release_branch)
  read -r branch latest <<<"$out"
  s=$(slug "$branch")
  # Images built from commits that exist only on this branch.
  local -A shas=()
  local c
  while read -r c; do [[ -n $c ]] && shas[${c:0:7}]=1; done \
    < <(git rev-list "$(git merge-base HEAD "$(master)")..HEAD")
  ((${#shas[@]})) || die "$branch has no hotfix commits yet"

  local -A current=()
  local repo tag
  while read -r repo tag; do current[$repo]=$tag; done < <(
    grep -rhoE --include='*.yaml' '[a-z0-9.-]+\.[a-z]+/[^ :"]+:[A-Za-z0-9._-]+ *# *\{"\$imagepolicy"' "${PROD_PATHS[@]}" |
      sed -E 's/ *# *\{.*//; s/:([^:]+)$/ \1/' | sort -u)

  local -a wanted=("$@") changes=()
  for repo in "${!current[@]}"; do
    if ((${#wanted[@]})); then
      local w hit=0
      for w in "${wanted[@]}"; do [[ $repo == */"$w" ]] && hit=1; done
      ((hit)) || continue
    fi
    local best='' best_ts=0 t
    while read -r t; do
      [[ $t =~ ^${s}-([0-9a-f]{7})-([0-9]+)$ ]] || continue
      [[ -n ${shas[${BASH_REMATCH[1]}]:-} ]] || continue
      ((BASH_REMATCH[2] > best_ts)) && best=$t best_ts=${BASH_REMATCH[2]}
    done < <("$GCLOUD" artifacts docker tags list "$repo" --format='value(tag)' 2>/dev/null | sed 's#.*/##')
    [[ -n $best && $best != "${current[$repo]}" ]] && changes+=("$repo ${current[$repo]} $best")
  done
  if ((${#changes[@]} == 0)); then
    info "No new $s-* images to pin. If you expected some, check the Cloud Build runs for $branch."
    return 0
  fi
  local line old new
  for line in "${changes[@]}"; do
    read -r repo old new <<<"$line"
    info "  ${repo##*/}: $old -> $new"
    local files
    files=$(grep -rlF --include='*.yaml' "$repo:$old" "${PROD_PATHS[@]}")
    # shellcheck disable=SC2086
    sed -i "s|${repo//./\\.}:$old|$repo:$new|g" $files
  done
  git --no-pager diff --stat >&2
  confirm "Commit and push these pins to $branch?"
  git commit --quiet -am "$(printf '%s on %s\n\n%s\n' "$PIN_SUBJECT" "$branch" "$(printf '%s\n' "${changes[@]}")")"
  git push --quiet "$REMOTE" "$branch"
  info "Pinned. Next: '$0 tag'."
}

# Every commit going to production must be on master already, so the next
# release from master can't silently undo a hotfix.
check_release_commits() { # range
  local c subject src bad=()
  while read -r c; do
    [[ -n $c ]] || continue
    subject=$(git log -1 --format=%s "$c")
    [[ $subject == "$PIN_SUBJECT"* || $subject == "$ROLLBACK_SUBJECT"* ]] && continue
    src=$(cherry_source "$c")
    if [[ -z $src ]] || ! is_ancestor "$src" "$(master)"; then
      bad+=("  $(git log -1 --format='%h %s' "$c")")
    fi
  done < <(git rev-list "$1")
  ((${#bad[@]} == 0)) && return 0
  if [[ ${ALLOW_UNMERGED:-0} == 1 ]]; then
    info "WARNING: releasing commits that aren't on master (ALLOW_UNMERGED=1):"
    printf '%s\n' "${bad[@]}" >&2
    info "Land them on master too, or the next release from master will undo them."
    return 0
  fi
  die "$(printf 'these commits are not cherry-picked from master:\n%s\nMerge to master and use %s hotfix, or set ALLOW_UNMERGED=1 in an emergency' "$(printf '%s\n' "${bad[@]}")" "$0")"
}

cmd_tag() {
  require_clean
  fetch
  local branch latest v new out
  out=$(require_on_release_branch)
  read -r branch latest <<<"$out"
  [[ -n $(git rev-list "$latest..HEAD") ]] || die "nothing on $branch since $latest"
  check_release_commits "$latest..HEAD"
  out=$(parse_version "$latest")
  read -r -a v <<<"$out"
  new="v${v[0]}.${v[1]}.$((v[2] + 1))"
  info "Hotfix $new on top of $latest:"
  git log --format='  %h %s' "$latest..HEAD" >&2
  confirm "Tag and push $new?"
  create_and_push_tag "$new" HEAD "$(printf 'Release %s: hotfix on %s\n\n%s\n' "$new" "$latest" "$(git log --format='  %h %s' "$latest..HEAD")")"
}

cmd_rollback() {
  local target=${1:-}
  [[ $target =~ $STRICT_RE ]] || die "usage: $0 rollback <vX.Y.Z>"
  require_clean
  fetch
  local latest branch
  latest=$(require_latest_tag)
  git rev-parse --verify --quiet "refs/tags/$target" >/dev/null || die "no tag $target"
  [[ $target != "$latest" ]] || die "production already runs $target"
  [[ $(printf '%s\n%s\n' "${target#v}" "${latest#v}" | sort -V | tail -1) == "${latest#v}" ]] ||
    die "$target is newer than $latest"
  branch=$(checkout_release_branch "$latest")
  local p
  for p in "${PROD_PATHS[@]}"; do
    if git cat-file -e "$target:$p" 2>/dev/null; then
      git restore --source="$target" --staged --worktree -- "$p"
    elif git cat-file -e "HEAD:$p" 2>/dev/null; then
      git rm -r --quiet -- "$p"
    fi
  done
  if git diff --cached --quiet; then
    die "production manifests in $target are identical to $branch; nothing to roll back"
  fi
  git --no-pager diff --cached --stat >&2
  info "Database migrations are not reversed by a rollback; check the release notes first."
  confirm "Commit to $branch and release it, restoring $target's manifests?"
  git commit --quiet -m "$ROLLBACK_SUBJECT $target" -m "Production was on $latest."
  git push --quiet -u "$REMOTE" "$branch"
  ASSUME_YES=1 cmd_tag
  info "Rolled back. Fix or revert the cause on master before the next release."
}

# --- main --------------------------------------------------------------------

args=()
while (($#)); do
  case $1 in
    --yes | -y) ASSUME_YES=1 ;;
    --from) FROM=${2:?--from needs a commit}; shift ;;
    --from=*) FROM=${1#--from=} ;;
    -h | --help) usage ;;
    *) args+=("$1") ;;
  esac
  shift
done
set -- "${args[@]+"${args[@]}"}"
(($#)) || usage 1
git rev-parse --show-toplevel >/dev/null 2>&1 || die "run inside the tracker repository"
cd "$(git rev-parse --show-toplevel)"

cmd=$1
shift
case $cmd in
  status) cmd_status "$@" ;;
  init) cmd_init "$@" ;;
  cut) cmd_cut "$@" ;;
  hotfix) cmd_hotfix "$@" ;;
  pin) cmd_pin "$@" ;;
  tag) cmd_tag "$@" ;;
  rollback) cmd_rollback "$@" ;;
  *) usage 1 ;;
esac
