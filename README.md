# williamhinkley — personal site

Hand-rolled static site (no framework, no build step): `index.html` + `styles.css` + `app.js`.
The **Flight Lab** section runs a real boundary-adaptive boustrophedon coverage-path
algorithm (`planBoustrophedon` in `app.js`) — a miniature of the flight-plan engine
built at Cloud Cowboy.

## Run locally

```powershell
python -m http.server 4173
# open http://localhost:4173
```

(Or just double-click `index.html` — no server required.)

## Deploy — recommended: GitHub Pages (free)

Because the site is pure static files, GitHub Pages hosts it for $0 with HTTPS,
and the repo itself doubles as portfolio evidence.

```powershell
cd william-hinkley-site
git init
git add .
git commit -m "Personal site"
gh repo create WiHi1131.github.io --public --source=. --push
```

A repo named exactly `WiHi1131.github.io` is served automatically at
**https://wihi1131.github.io** within a couple of minutes (check the repo's
Settings → Pages if it doesn't appear; source should be `main` / root).

To update the site later: edit the files, `git commit`, `git push`. Done.

### Optional: custom domain (~$10/year)

1. Buy a domain (e.g. `williamhinkley.com`) at Porkbun, Namecheap, or Cloudflare Registrar.
2. In the repo: Settings → Pages → Custom domain → enter the domain (this creates a `CNAME` file).
3. At your DNS provider, add a `CNAME` record pointing `www` → `wihi1131.github.io`,
   and `A` records for the apex per [GitHub's docs](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
4. Tick "Enforce HTTPS".

### Alternatives (also free, equally good)

- **Cloudflare Pages** — drag-and-drop or git-connected, faster global CDN, unlimited bandwidth.
- **Netlify** — drag-and-drop deploy in 30 seconds (free tier has a 100 GB/month bandwidth cap; plenty).

GitHub Pages is recommended because recruiters clicking your GitHub will find the
site's source sitting right at the top of your profile.
