#!/usr/bin/env bash
# Reset an LS Operation Audit user's password (self-hosted Supabase on vps1).
#
# Run on vps1:
#   ~/opsaudit/app/scripts/reset-password.sh <email> [new-password]
#   ~/opsaudit/app/scripts/reset-password.sh --list          # show all users
#
# Without a password, a random 12-character one is generated and printed.
# After setting it, the script logs in through the auth API to prove it works.
#
# Settings (environment overrides):
#   DB_CONTAINER  Postgres container         (default: supabase-db)
#   API_URL       Supabase API, local side   (default: http://127.0.0.1:54321)
#   ENV_FILE      app env with the anon key  (default: <app>/.env.local)
set -euo pipefail

DB_CONTAINER="${DB_CONTAINER:-supabase-db}"
API_URL="${API_URL:-http://127.0.0.1:54321}"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env.local}"

die() { echo "error: $*" >&2; exit 1; }

usage() {
  sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

psql_q() { docker exec -i "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

command -v docker >/dev/null || die "docker not found (run this on vps1)"

case "${1:-}" in
  ""|-h|--help) usage $([[ -z "${1:-}" ]] && echo 1 || echo 0) ;;
  --list)
    psql_q -F $'\t' -c "select email, coalesce(to_char(last_sign_in_at, 'YYYY-MM-DD HH24:MI'), 'never'),
                               case when banned_until > now() then 'BANNED' else '' end
                        from auth.users order by email" |
      { printf 'EMAIL\tLAST SIGN-IN\tSTATUS\n'; cat; } | column -t -s $'\t'
    exit 0 ;;
esac

EMAIL="$(echo "$1" | tr '[:upper:]' '[:lower:]')"
PASSWORD="${2:-}"
GENERATED=0
if [[ -z "$PASSWORD" ]]; then
  PASSWORD="$(LC_ALL=C tr -dc 'A-HJ-NP-Za-km-z2-9' </dev/urandom | head -c 12)"
  GENERATED=1
fi
(( ${#PASSWORD} >= 6 )) || die "password must be at least 6 characters"

# Look up the user (variables are passed to psql, never pasted into SQL).
USER_ID="$(psql_q -v email="$EMAIL" <<'SQL'
select id from auth.users where lower(email) = :'email';
SQL
)"
[[ -n "$USER_ID" ]] || die "no user with email $EMAIL (try --list)"

# Set the bcrypt hash GoTrue expects and make sure the email counts as confirmed.
psql_q -v id="$USER_ID" -v pw="$PASSWORD" <<'SQL' >/dev/null
set search_path = public, extensions;
update auth.users
   set encrypted_password = crypt(:'pw', gen_salt('bf')),
       email_confirmed_at = coalesce(email_confirmed_at, now()),
       updated_at         = now()
 where id = :'id';
SQL

BANNED="$(psql_q -v id="$USER_ID" <<'SQL'
select 1 from auth.users where id = :'id' and banned_until > now();
SQL
)"
if [[ -n "$BANNED" ]]; then
  echo "Password updated for $EMAIL, but this user is BANNED and still cannot log in."
  (( GENERATED )) && echo "New password: $PASSWORD"
  exit 0
fi

# Verify with a real login.
ANON_KEY="$(grep -E '^NEXT_PUBLIC_SUPABASE_ANON_KEY=' "$ENV_FILE" 2>/dev/null | cut -d= -f2- | tr -d '"'"'" || true)"
if [[ -z "$ANON_KEY" ]]; then
  echo "Password updated for $EMAIL (not verified: no anon key in $ENV_FILE)"
else
  BODY="$(EMAIL="$EMAIL" PASSWORD="$PASSWORD" python3 -c \
    'import json,os; print(json.dumps({"email":os.environ["EMAIL"],"password":os.environ["PASSWORD"]}))')"
  CODE="$(curl -s -o /dev/null -w '%{http_code}' -X POST "$API_URL/auth/v1/token?grant_type=password" \
          -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' --data-binary "$BODY")"
  [[ "$CODE" == 200 ]] || die "password was set but test login returned HTTP $CODE"
  echo "Password updated for $EMAIL and test login OK"
fi
(( GENERATED )) && echo "New password: $PASSWORD"
exit 0
