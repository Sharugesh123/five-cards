# Deployment

## 0. Accounts
GitHub repo (private), Firebase projects **fivecards-dev** and **fivecards-prod** on the **Blaze** plan (required for Functions + Secret Manager), Vercel project with *Root Directory = `web`*.

## 1. Firebase (per project)
1. Console → Authentication → enable Email/Password, Google, **Anonymous**. Set authorised domains (your Vercel domains only). Turn on email enumeration protection.
2. Realtime Database → create (pick a region near players, e.g. `asia-southeast1` for India) → note the URL.
3. App Check → register the web app with **reCAPTCHA Enterprise**; copy the site key. After a day of verified traffic, click **Enforce** for *Realtime Database* and *Cloud Functions*. (Dev: add a debug token.)
4. Google Cloud Console → Credentials → restrict the browser API key: *HTTP referrers* = your domains; *API restrictions* = Identity Toolkit, Token Service, Firebase Realtime Database, Firebase App Check, Cloud Functions.
5. `firebase use --add` (aliases `dev`, `prod` in `.firebaserc`).
6. Secrets: `firebase functions:secrets:set TURN_CREDENTIAL --project prod` (use `none` if you have no TURN server). Non-secret switches live in `functions/.env.prod`.
7. `npm run deploy:prod` (or run the **Deploy backend** workflow; protect the `prod` environment with required reviewers).
8. Create the first admin (locally, with a service account you then delete from disk):
   `GOOGLE_APPLICATION_CREDENTIALS=sa.json node scripts/grant-role.mjs you@example.com admin`

## 2. Vercel
Import the GitHub repo → Root Directory `web` → set the env vars from `web/.env.example` for *Production* (prod Firebase project) and *Preview* (dev project). Security headers/CSP come from `web/vercel.json`. Add your custom domain (HTTPS is automatic; HSTS preload header is set).

## 3. Environments
| | dev | prod |
|---|---|---|
| Firebase project | fivecards-dev | fivecards-prod |
| App Check | debug token allowed, `ENFORCE_APP_CHECK=false` | enforced |
| Vercel | Preview deployments | Production |
| Data | disposable | backed up |
Never point a Preview deployment at the prod project.

## 4. Versioning & forced updates
Bump `web/package.json` version per release (shown in the lobby footer and sent with every API call). To retire a broken client, set **Minimum client version** in Admin → Overview; older clients get an "Update required" screen and the server rejects their calls.
