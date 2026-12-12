# Deploying Elite Mortality Watch on Toolforge

Target: <https://edw.toolforge.org/>. Repository: <https://github.com/hugolpz/edw>.
Commands follow the Toolforge docs; check `toolforge webservice --help` and
`toolforge jobs --help` if one has changed.

The service has two parts:

- **web service**: `server/index.mjs` (no dependencies) serves the built app
  (`dist/`) and the dataset (`public/data/elites.json`);
- **data job**: the data commands (`scripts/countries.js`, see README) download
  from Wikidata into `data/raw/` and write `public/data/elites.json`. They
  need Node only, no `npm install`.

Deploys replace `dist/`, `server/`, `scripts/`, `src/`, `queries/` and
`package.json`. They never touch `public/data/`, `data/raw/` or `.env`, so
the data survive every deploy.

## Prerequisites

1. The tool `edw` exists at <https://toolsadmin.wikimedia.org/>.
2. The code is on GitHub: <https://github.com/hugolpz/edw>.

## First install (by hand)

```bash
ssh login.toolforge.org
become edw
mkdir -p ~/www/js && cd ~/www/js
git clone https://github.com/hugolpz/edw .      # the folder must be empty
cp .env.example .env
nano .env                  # PORT=8000, DEPLOY_SECRET (see below)
chmod 600 .env

toolforge webservice --help           # pick a Node type >= 20 (e.g. node20)
toolforge webservice node20 shell     # a shell inside the Node runtime
  cd ~/www/js && npm ci && npm run build && exit
```

Download the data once, as a job (about 30 minutes; the web service is not
needed for this):

```bash
toolforge jobs images                 # check the Node image name
toolforge jobs run fetch --image node20 --mem 2Gi --wait \
  --command "cd ~/www/js && WIKIDATA_CONTACT=https://edw.toolforge.org npm run fetch-countries > data/fetch.log 2>&1"
```

Then start the site:

```bash
toolforge webservice node20 start
toolforge webservice node20 logs      # if it does not come up
```

## Refresh the data

New deaths and corrected causes on Wikidata are picked up by a refresh.
Weekly, as a scheduled job (all countries from scratch):

```bash
toolforge jobs run refresh --image node20 --mem 2Gi --schedule "17 3 * * 1" \
  --command "cd ~/www/js && WIKIDATA_CONTACT=https://edw.toolforge.org npm run refresh-countries > data/fetch.log 2>&1"
```

One country, now:

```bash
toolforge jobs run refresh-q159 --image node20 --mem 2Gi \
  --command "cd ~/www/js && npm run refresh-country -- Q159 > data/fetch.log 2>&1"
```

The dataset is replaced in place: visitors get it on their next reload, with
no restart. Note that `refresh-countries` deletes the cache first; if
Wikidata fails half way, the next `fetch-countries` resumes from what was
saved.

## Add a country

Add it in the repository, so the next deploy keeps it:

```bash
npm run add-country -- Q20            # on your computer
```

Commit `src/domain/countries.json` and push: CI deploys the new list. Then
download its data on Toolforge:

```bash
toolforge jobs run fetch-q20 --image node20 --mem 2Gi \
  --command "cd ~/www/js && npm run fetch-countries > data/fetch.log 2>&1"
```

## Automatic deploy from GitHub

Every push to `main` that passes CI deploys itself. GitHub holds no SSH key
and no Toolforge password: the `deploy` job in `.github/workflows/ci.yml`
builds the app, packs the release into a tarball and uploads it to the
running service, signed with a shared secret (HMAC). The server checks the
signature, validates the archive, swaps the files in, restarts, and reports
its version; the job waits until `/version` shows the new commit.

**One-time setup**

1. Generate a secret: `openssl rand -hex 32`.
2. On Toolforge, put it in `~/www/js/.env`: `DEPLOY_SECRET=<the secret>`, then
   `toolforge webservice node20 restart`.
3. On GitHub, Settings → Environments → New environment `production`:
   - secret `DEPLOY_SECRET` = the same value;
   - variable `DEPLOY_URL` = `https://edw.toolforge.org` (no trailing slash);
   - optional: "Required reviewers" to approve each deploy.
4. Push to `main` and watch the Actions tab.

From then on, do not `git pull` in `~/www/js`: deploys overwrite the release
folders. The previous release is kept in `.deploy/prev/` for a manual
rollback (move the folders back and restart).

**Safety:** without `DEPLOY_SECRET` the `/deploy` endpoint does not exist
(404). Requests need a valid HMAC and a timestamp under 5 minutes old. The
archive is listed before extraction and may contain only regular files under
the release folders (no symlinks, absolute or `..` paths). One deploy runs at
a time. To turn it off, empty `DEPLOY_SECRET` and restart.

## Wikimedia login (optional, for editing)

The Investigator can edit Wikidata, and save keywords on Meta, as the
logged-in user. Without these settings the site is read-only.

1. Propose an OAuth 2.0 consumer on Meta:
   <https://meta.wikimedia.org/wiki/Special:OAuthConsumerRegistration/propose/oauth2>
   - **confidential** client, callback URL `https://edw.toolforge.org/`;
   - grants: basic rights, **edit existing pages**, **create, edit, and move
     pages** (the keyword page `User:<name>/edw` may not exist yet).
   A consumer has one callback URL: register a second one with
   `http://localhost:5173/` for local development.
2. Add the client id and secret to `~/www/js/.env` (see `.env.example`):
   `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`,
   `OAUTH_REDIRECT_URI=https://edw.toolforge.org/`, and `CONTACT`.
3. `toolforge webservice node20 restart`, then open
   <https://edw.toolforge.org/auth/config>: it should show
   `"enabled":true` and the client id, never the secret.

Edits go through `POST /api/wiki`, which only relays: edit tokens, user info,
new cause-of-death (P509) and manner-of-death (P1196) statements with their
references, and edits of the user's own `User:<name>/edw` page on Meta (the
user name comes from Wikimedia, never from the browser). Everything else is
refused.

## Check

- <https://edw.toolforge.org/version>: the commit running.
- <https://edw.toolforge.org/data/elites.json>: the dataset (404 until the first fetch).
- <https://edw.toolforge.org/auth/config>: login on or off.

## Local development

`npm run dev` serves the app and `public/data/elites.json`. To try the
production server: `npm run build && npm start`, then <http://localhost:8787/>.
