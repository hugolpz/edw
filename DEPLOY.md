# Deploying Elite Mortality Watch on Toolforge

Target: <https://edw.toolforge.org/>. Repository: <https://github.com/hugolpz/edw>.
Toolforge runs both the web service and the data downloads as **jobs**
(`toolforge webservice` is deprecated). Check `toolforge jobs --help` if a
command has changed.

The service has two parts:

- **web service**: `server/index.mjs` (no dependencies) serves the built app
  (`dist/`) and the dataset (`public/data/index.json` and
  `public/data/countries/<QID>.json`), gzipped. It runs as the job
  named `webservice`.
- **data jobs**: the data commands (`scripts/countries.js`, see README) download
  from Wikidata into `data/raw/` and write the dataset in `public/data/`.

A job's `--command` is not run through a shell, so `cd … && …` does not work
there. Two wrappers in `scripts/toolforge/` do it instead:

- `build.sh`: `npm ci` and `npm run build`;
- `npm.sh <script> [args]`: runs `npm run <script>` in the app folder and
  appends its output to `data/fetch.log`.

Deploys replace `dist/`, `server/`, `scripts/`, `src/`, `queries/` and
`package.json`. They never touch `public/data/`, `data/raw/` or `.env`, so
the data survive every deploy.

## Prerequisites

1. The tool `edw` exists at <https://toolsadmin.wikimedia.org/>.
2. The code is on GitHub: <https://github.com/hugolpz/edw>.

## Everyday commands

As `tools.edw` (`ssh login.toolforge.org`, then `become edw`):

| Task | Command |
|---|---|
| List jobs | `toolforge jobs list` |
| Start the site | `toolforge jobs run --webservice --image node20` |
| Restart the site (after editing `.env`) | `toolforge jobs restart webservice` |
| Site logs | `toolforge jobs logs webservice` (add `-f` to follow) |
| Stop the site | `toolforge jobs delete webservice` |
| Download progress | `tail -f ~/www/js/data/fetch.log` |
| Node images available | `toolforge jobs images` |

If `jobs run` answers "A job with the name webservice already exists", an
old web service is still registered: `toolforge jobs delete webservice`,
check that `toolforge jobs list` is empty, then start again.

## First install (by hand)

```bash
ssh login.toolforge.org
become edw
mkdir -p ~/www/js && cd ~/www/js
git clone https://github.com/hugolpz/edw .      # the folder must be empty
cp .env.example .env
nano .env                  # DEPLOY_SECRET (see below); PORT only if Toolforge needs one
chmod 600 .env

toolforge jobs run build --image node20 --wait \
  --command "bash /data/project/edw/www/js/scripts/toolforge/build.sh"
toolforge jobs logs build             # if the build failed
toolforge jobs delete build           # one-off jobs stay listed until deleted
```

Download the data once (about 30 minutes; the site is not needed for this):

```bash
toolforge jobs run fetch --image node20 --mem 2Gi \
  --command "bash /data/project/edw/www/js/scripts/toolforge/npm.sh data:sync"
tail -f ~/www/js/data/fetch.log       # done when it says "Saved … people"
```

Start the site (it shows "No dataset yet" until the download is done):

```bash
toolforge jobs run --webservice --image node20
toolforge jobs logs webservice        # should say "Elite Mortality Watch server on :<port>"
```

The server reads the port from the `PORT` variable that Toolforge sets;
`PORT` in `.env` is only used when the platform sets none.

## Refresh the data

New deaths and corrected causes on Wikidata are picked up by a refresh.
Weekly, as a scheduled job (all countries from scratch):

```bash
toolforge jobs run refresh --image node20 --mem 2Gi --schedule "17 3 * * 1" \
  --command "bash /data/project/edw/www/js/scripts/toolforge/npm.sh data:reset"
```

One country, now:

```bash
toolforge jobs run refresh-q159 --image node20 --mem 2Gi \
  --command "bash /data/project/edw/www/js/scripts/toolforge/npm.sh data:refresh -- Q159"
```

The dataset is replaced in place: visitors get it on their next reload, with
no restart. Note that `data:reset` deletes the cache first; if
Wikidata fails half way, the next `data:sync` resumes from what was
saved. Delete finished one-off jobs with `toolforge jobs delete <name>`.

## Add a country

Add it in the repository, so the next deploy keeps it:

```bash
npm run data:add -- Q20               # on your computer
```

Commit `src/domain/countries.json` and push: CI deploys the new list. Then
download its data on Toolforge:

```bash
toolforge jobs run fetch-q20 --image node20 --mem 2Gi \
  --command "bash /data/project/edw/www/js/scripts/toolforge/npm.sh data:sync"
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
   `toolforge jobs restart webservice`.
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

**If a deploy fails with HTTP 401**, the server refused the signature. Its
log says why: `toolforge jobs logs webservice | grep "deploy refused"`.
"bad signature" means the two secrets differ; "secret missing or too short"
means `.env` has none or the site was not restarted after setting it.
After the upload, the server exits and Toolforge starts it again on the new
files; the job then waits for `/version` to show the new commit.

## Wikimedia login (optional, for editing)

The Investigator can edit Wikidata, and save keywords on Meta, as the
logged-in user. Without these settings the site is read-only.

1. Propose an OAuth 2.0 consumer on Meta:
   <https://meta.wikimedia.org/wiki/Special:OAuthConsumerRegistration/propose/oauth2>
   - **confidential** client, callback URL `https://edw.toolforge.org/`;
   - grants: basic rights, **edit existing pages**, **create, edit, and move
     pages** (the keyword page `User:<name>/edw` may not exist yet).
   A consumer has one callback URL: register a second one for local
   development, with `http://localhost:8079/oauth/wikimedia/success`. Any
   path of the site works as callback: the app finishes the login and goes
   back to the page where it started.
2. Add the client id and secret to `~/www/js/.env` (see `.env.example`):
   `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`,
   `OAUTH_REDIRECT_URI=https://edw.toolforge.org/`, and `CONTACT`.
3. `toolforge jobs restart webservice`, then open
   <https://edw.toolforge.org/auth/config>: it should show
   `"enabled":true` and the client id, never the secret.

Edits go through `POST /api/wiki`, which only relays: edit tokens, user info,
new statements of the properties the edit form offers (cause of death P509,
manner of death P1196, sex or gender P21, ethnic group P172, date of birth
P569; one list, `EDITABLE` in `src/modules/wikiedits/data/claims.js`) with their
references, and edits of the user's own `User:<name>/edw` page on Meta (the
user name comes from Wikimedia, never from the browser). Everything else is
refused.

## Check

- <https://edw.toolforge.org/version>: the commit running.
- <https://edw.toolforge.org/data/index.json>: the dataset index (404 until the first fetch).
- <https://edw.toolforge.org/auth/config>: login on or off.

## Local development

`npm run dev` serves the app and the dataset in `public/data/` on
<http://localhost:8079/> (it refuses to start on another port). For login,
put the local consumer in `.env`, `VITE_OAUTH_CLIENT_ID`,
`VITE_OAUTH_REDIRECT_URI=http://localhost:8079/oauth/wikimedia/success`,
`OAUTH_CLIENT_SECRET` and `INSECURE_COOKIES=1`, and run `npm run server`
next to it. To try the
production server: `npm run build && npm start`, then <http://localhost:8080/>.
