#!/usr/bin/env bash
# Upload a signed APK to Firebase App Distribution using a temporary ADC file.
set -euo pipefail
set +x
: "${RUNNER_TEMP:?RUNNER_TEMP is required}"
: "${FIREBASE_SERVICE_ACCOUNT_JSON:?Set the FIREBASE_SERVICE_ACCOUNT_JSON secret}"
: "${FIREBASE_APP_ID:?Set the FIREBASE_APP_ID variable}"
: "${FIREBASE_TESTER_GROUPS:?Set the FIREBASE_TESTER_GROUPS variable}"
: "${APK_PATH:?APK_PATH is required}"
[[ -f "$APK_PATH" ]] || { echo 'APK file not found.' >&2; exit 1; }
[[ "$FIREBASE_APP_ID" =~ ^1:[0-9]+:android:[a-zA-Z0-9]+$ ]] || { echo 'FIREBASE_APP_ID must be a Firebase Android App ID, not the package ID.' >&2; exit 1; }
# Never print the JSON, even if it is malformed.
node -e 'try {const c=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);if(c.type!=="service_account"||!c.client_email||!c.private_key)process.exit(1)}catch{process.exit(1)}' || { echo 'The Firebase service account secret is not a valid service-account JSON.' >&2; exit 1; }
umask 077
credentials_file="$(mktemp "$RUNNER_TEMP/firebase-adc-XXXXXXXX.json")"
trap 'rm -f -- "$credentials_file"' EXIT
printf '%s' "$FIREBASE_SERVICE_ACCOUNT_JSON" > "$credentials_file"
export GOOGLE_APPLICATION_CREDENTIALS="$credentials_file"
# Keep optional notes in an environment variable rather than interpolating user input into shell code.
npx --yes firebase-tools@15.40.0 appdistribution:distribute "$APK_PATH" \
  --app "$FIREBASE_APP_ID" --groups "$FIREBASE_TESTER_GROUPS" \
  --release-notes "${FIREBASE_RELEASE_NOTES:-Android test build}" --non-interactive
