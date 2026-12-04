#!/bin/sh
# Regenerates the Dart client of the starter API (design D5) from api/openapi.yaml.
#
# Usage: scripts/gen-dart-client.sh
# Needs: Docker, and the Flutter toolchain on PATH (`dart`).
# Output: app/packages/api_client (committed; a fresh clone builds without running this script).
#
# Generator: openapi-generator v7.28.0, `dart-dio`, serialization with json_serializable
# (+ copy_with_extension), then build_runner writes the *.g.dart files.
# Hand-maintained files that the generator must not overwrite (see .openapi-generator-ignore):
# pubspec.yaml, build.yaml, analysis_options.yaml, README.md. `test/` and `doc/` are not generated.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
out=$root/app/packages/api_client
image=openapitools/openapi-generator-cli:v7.28.0

mkdir -p "$out"
cat >"$out/.openapi-generator-ignore" <<'IGNORE'
# Managed by scripts/gen-dart-client.sh. Files below are maintained by hand.
pubspec.yaml
build.yaml
analysis_options.yaml
README.md
test/**
doc/**
.gitignore
git_push.sh
IGNORE

# Remove stale generated sources (a removed model must disappear).
rm -rf "$out/lib"

docker run --rm -u "$(id -u):$(id -g)" -v "$root:/local" "$image" generate \
  -i /local/api/openapi.yaml \
  -g dart-dio \
  -o /local/app/packages/api_client \
  --additional-properties=pubName=api_client,serializationLibrary=json_serializable,nullSafe=true

cd "$out"
dart pub get
dart run build_runner build --delete-conflicting-outputs
# The package lock file is not needed: the app resolves the package through its path dependency.
rm -f "$out/pubspec.lock"
echo "api_client regenerated in app/packages/api_client"
