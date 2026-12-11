# Portfolio

Saaiq Ahmed's portfolio site. Every page is built ahead of time into plain files
([Next.js](https://nextjs.org) static export) and served by Cloudflare. The one piece of code
that runs when someone visits is a small Cloudflare Worker that passes contact-form messages on
by email.

- [Run it locally](#run-it-locally)
- [Edit the content](#edit-the-content)
- [Tests](#tests)
- [Put it live](#put-it-live)
- [Security notes](#security-notes)

## Run it locally

You need [Node.js](https://nodejs.org) 24 or newer.

```sh
npm install
npm run dev
```

The site is then at <http://localhost:3000> and reloads as you edit.

To try it on a phone, connect the phone to the same Wi-Fi and open the **Network** address that
`npm run dev` prints (it looks like `http://192.168.1.20:3000`). Next.js refuses its scripts to any
address but `localhost` unless `next.config.ts` lists it under `allowedDevOrigins`, and without
them nothing that needs a script works: the timeline stays on its first event, cards do not turn
and filters do nothing. It lists this computer's own private addresses, read when the server
starts, so restart the server after joining a different network. If the phone still gets a page
that does not respond, look in the terminal for "Blocked cross-origin request".

`npm run dev` has no contact-form Worker behind it. To see the site exactly as Cloudflare will
serve it, files and Worker together, build it and preview it:

```sh
npm run build
npm run preview
```

That serves <http://localhost:8787>. The form there answers "This form is not set up yet" until
the Worker has its secrets. To give it some locally, create a file named `.dev.vars` (Git
ignores it) with the four values described under [Worker secrets](#5-worker-secrets):

```ini
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
RESEND_API_KEY=your-resend-key
CONTACT_TO=your-inbox-address
CONTACT_FROM="Portfolio <form@your-domain>"
```

The Turnstile value above is Cloudflare's published test secret, which matches the test site key
the project starts with.

| Command             | What it does                                                       |
| ------------------- | ------------------------------------------------------------------ |
| `npm run dev`       | Development server on port 3000                                    |
| `npm run build`     | Builds the site into `out/`                                        |
| `npm run preview`   | Serves `out/` and the Worker on port 8787, the way Cloudflare does |
| `npm run deploy`    | Builds, then puts the site live from your machine                  |
| `npm test`          | Unit tests                                                         |
| `npm run test:e2e`  | Browser tests against the built site (see [Tests](#tests))         |
| `npm run lint`      | ESLint                                                             |
| `npm run typecheck` | TypeScript                                                         |
| `npm run format`    | Formats every file with Prettier (`format:check` only reports)     |
| `npm run screens`   | Screenshots of every page at every size (run `preview` first)      |
| `npm run brand`     | Redraws the icons and the share image (see [Pictures](#pictures))  |

### Motion

Every visitor gets the full motion, even one whose device asks for less: the turning cards, the
gliding sections and the map are much of what the site is for, so this is deliberate. Two
libraries drive it. [GSAP](https://gsap.com) moves the home sections, the wheel's glide, the
timeline and the comet that stands in for the mouse's arrow; [anime.js](https://animejs.com) turns the cards over and flies the map's line from
Perth to Melbourne. GSAP is free to use but not open source (its own "Standard" licence);
anime.js is MIT. Each loads after the page has appeared, so a page never waits for either.

As a home section leaves, its gradient art falls into a black hole, and it pours back out as the
section returns: a small WebGL shader bends the picture ([src/components/warp.ts](src/components/warp.ts)),
only while it moves. The comet is drawn on a canvas, only while the mouse moves, and only on
devices with a mouse or trackpad; text fields keep the browser's own cursor.

A browser that cannot draw in 3D cross-fades a card's faces instead of turning it, and lays the
wheel out flat. One without WebGL twists and shrinks the art instead of bending it.

## Edit the content

Everything you would change lives in [content/](content/). No component code needs to change.
Each file is checked when the site builds: a typo or a missing field stops the build and names
the file and the field.

### Site settings

[content/site.ts](content/site.ts) holds your name, the site's address, the keywords under your
name, the paragraph and photo on the home page, the résumé file, your LinkedIn and GitHub links,
the project tags and the list of technologies.

A technology with an `icon` shows that logo; the value is a slug from
[simpleicons.org](https://simpleicons.org). With no `icon`, or with a slug that set does not
have, the name is shown as a chip. So if a logo does not appear, check the slug's spelling.

### Projects

One file per project in [content/projects/](content/projects/). The file's name is the
project's address: `rental-market-forecasting.mdx` is served at
`/projects/rental-market-forecasting`. Use lower case and hyphens.

The settings between the `---` lines at the top:

| Field      | Needed | What it is                                                         |
| ---------- | ------ | ------------------------------------------------------------------ |
| `title`    | yes    | The project's name                                                 |
| `year`     | yes    | Used to sort and to filter                                         |
| `summary`  | yes    | A sentence or two for the back of the card, 200 characters at most |
| `tags`     | yes    | One or more tag keys from `content/site.ts`                        |
| `tech`     | yes    | One or more technology keys from `content/site.ts`                 |
| `cover`    | yes    | The main picture: `alt` text, and `src` once you have the file     |
| `gallery`  | no     | More pictures, each with `alt` and `src`                           |
| `github`   | no     | Link to the code                                                   |
| `team`     | no     | People, each with a `name` and an optional `linkedin` link         |
| `featured` | no     | `true` puts the project on the wheel of cards on the home page     |

Below the second `---`, write the project up in Markdown.

To add a project, copy an existing file, rename it and change its contents. To remove one,
delete its file.

### Timeline

One file per event in [content/timeline/](content/timeline/), with `year`, an optional `month`,
a `title`, optional `photos` and a few sentences of text. Events are ordered by date, not by
file name.

A file with `type: map` is a map interlude instead: it draws a flight path between two places as
the page scrolls. Give it `from` and `to`, each with a `name`, `lat` and `lon`. The map is a
drawing of Australia, so both places need to be there.

### Pictures

Put picture files (PNG, JPEG, WebP or AVIF) in [content/images/](content/images/), in folders if
you like, and name one with `src` relative to that folder:

```yaml
cover:
  src: rental-market-forecasting/cover.png
  alt: Line chart of forecast rent against actual rent
```

The build makes the smaller copies each screen needs. Use the largest original you have. Every
picture needs `alt` text. A picture with no `src` is drawn as a labelled placeholder. Restart
`npm run dev` after adding a picture, since the copies are made when it starts.

How fast a page appears on a phone depends mostly on the picture it opens on: a project's cover,
and the first photo of the first timeline event. Keep those free of transparent backgrounds
where you can. Transparency made the copies of the portrait three times as heavy as the same
picture without it.

The résumé is a file in [public/](public/); replace it and, if its name changed, update `resume`
in `content/site.ts`. Anyone can download it, and this repository is public, so check first
that the file holds no email address or phone number. A Word file keeps text that the page does
not show:

- a footer or header kept for pages the document does not have. Open the footer, then untick
  **Different First Page** and **Different Odd & Even Pages** to see every one of them;
- comments, tracked changes and the names in the file's properties. **File > Info > Check for
  Issues > Inspect Document** finds and removes these, but not the footers above.

Check before you commit: a file that has been committed stays in the repository's history after
it is replaced.

The browser-tab icons and the picture shown when the site is shared are files in
[src/app/](src/app/). After changing your name, the icon or the title slide, redraw them: run
`npm run dev`, then `npm run brand` in a second terminal, and commit the result.

### Placeholders

Everything that still holds sample content or a stand-in value is marked `PLACEHOLDER`. Find
them all with:

```sh
git grep -n PLACEHOLDER
```

## Tests

```sh
npm test            # unit tests
npm run test:e2e    # browser tests
```

On Windows, if every unit test file fails with "Vitest failed to find the runner", the terminal
has the project's drive letter in lower case (`d:\…`). Vitest 4 trips over that. Change to the
same folder with a capital letter (`cd D:\…`) and run the tests again.

The browser tests need their browsers once: `npx playwright install chromium webkit firefox`.

`npm run test:e2e` builds the site with Cloudflare's test key for the spam check, serves it with
the Worker, and starts a stand-in for the email service, so no real message is ever sent. It
then runs at phone, tablet and desktop sizes in Chromium and WebKit, and once at desktop size in
Firefox.

Two things to know when running it on your own machine:

- It uses whatever is already serving port 8787. Stop `npm run preview` first, or the tests run
  against that copy of the site and the contact-form tests fail.
- It leaves a build made with the test key in `out/`. `npm run deploy` always builds again
  first, so this only matters if you call `wrangler deploy` yourself.

GitHub runs the formatting check, the linter, the type check, both sets of tests and the build
on every push ([.github/workflows/ci.yml](.github/workflows/ci.yml)). A push to `main` is then
put live, and only if every check passed.

## Put it live

These are the steps that need your accounts. They are in the order that works: each one relies
on the ones before it. Cloudflare's and Resend's dashboards rename their menus now and then, so
a label below may have moved slightly.

### 1. Cloudflare account

1. Sign up at <https://dash.cloudflare.com/sign-up> and confirm your email address. The free
   plan covers everything here.
2. In this folder, run `npx wrangler login` and approve the request in the browser.
3. Run `npm run deploy`. The first time, Wrangler asks you to choose a `workers.dev` subdomain.
   It then prints the site's temporary address, `https://portfolio.<your-subdomain>.workers.dev`.

The site is now live at that address. The contact form answers "This form is not set up yet"
until step 5.

### 2. Domain

1. Either buy the domain from Cloudflare (**Domain registration > Register domains**), which
   needs nothing more, or buy it elsewhere and add it to Cloudflare (**Add a domain**), then
   set the two nameservers Cloudflare gives you at the company you bought it from. Wait until
   Cloudflare shows the domain as **Active**.
2. In [wrangler.jsonc](wrangler.jsonc), uncomment the `routes` line and put your domain in place
   of `example.com`.
3. In [content/site.ts](content/site.ts), set `url` to `https://` followed by your domain. Links
   in the sitemap and in shared previews are built from it.
4. Commit both changes. They take effect at the next deploy (step 7, or `npm run deploy`).

Wrangler creates the DNS record and the certificate itself. If the domain already has an `A`,
`AAAA` or `CNAME` record for the bare name, delete it first or the deploy is refused. Once the
domain is connected, the `workers.dev` address stops answering.

To serve `www` as well, add a second entry to `routes` with `www.` in front of the domain.

### 3. Turnstile keys

Turnstile is the spam check on the contact form.

1. In the Cloudflare dashboard, open **Turnstile** and choose **Add widget**.
2. Give it a name, add your domain under hostnames, keep the mode as **Managed**, and create it.
3. Copy the **site key** into [content/site.ts](content/site.ts), replacing the test key in the
   `turnstileSiteKey` line. This key is public, so it belongs in the repository.
4. Keep the **secret key** for step 5. It must never be committed.

With your own site key in place, the form on `localhost` only passes the check if you also add
`localhost` to the widget's hostnames.

### 4. Resend

Resend sends the email. It refuses to send from a domain it has not verified.

1. Sign up at <https://resend.com>.
2. Under **Domains**, add your domain. Resend lists DNS records to create.
3. Add each of those records in Cloudflare, under the domain's **DNS > Records**, exactly as
   shown. If Resend offers to add them to Cloudflare for you, that does the same thing.
4. Back in Resend, wait for the domain to show as **Verified**.
5. Under **API Keys**, create a key with **Sending access**, limited to that domain. Copy it now:
   it is shown once. Keep it for step 5.

### 5. Worker secrets

The Worker reads four secrets. Run each command and paste the value when asked. Nothing is
written to a file.

```sh
npx wrangler secret put RESEND_API_KEY --env=""
npx wrangler secret put TURNSTILE_SECRET_KEY --env=""
npx wrangler secret put CONTACT_TO --env=""
npx wrangler secret put CONTACT_FROM --env=""
```

| Secret                 | Value                                                                     |
| ---------------------- | ------------------------------------------------------------------------- |
| `RESEND_API_KEY`       | The key from step 4                                                       |
| `TURNSTILE_SECRET_KEY` | The secret key from step 3                                                |
| `CONTACT_TO`           | The inbox that should receive the messages                                |
| `CONTACT_FROM`         | The sender, on the domain Resend verified: `Portfolio <form@example.com>` |

`CONTACT_TO` is a secret so that your address never appears in this public repository. A
visitor's address is only ever used as the reply-to, so replying to a message answers them.

The empty `--env=""` picks the live site's settings and not those the tests use.

Then send yourself a message from the live form. If the form reports a failure, open the
browser's developer tools, send again, and read the `error` value in the answer to
`/api/contact` on the Network tab:

| `error`          | Meaning                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `not_configured` | One of the four secrets is missing                                                                                                                                 |
| `challenge`      | The spam check failed: the site key and secret key are not a pair, or the site's hostname is not on the widget                                                     |
| `unsent`         | Resend refused the message: the domain is not verified, the key is wrong, or `CONTACT_FROM` is not on the verified domain. Resend's **Logs** page gives the reason |
| `rate_limited`   | More than five messages in a minute from one address                                                                                                               |

The Worker keeps no logs, by design, so that answer is the place to look.

### 6. GitHub secrets

These let GitHub deploy for you.

1. In the Cloudflare dashboard, open **My Profile > API Tokens > Create Token** and use the
   **Edit Cloudflare Workers** template. Under account resources choose your account, and under
   zone resources choose your domain. Create the token and copy it: it is shown once.
2. Find your account ID with `npx wrangler whoami`.
3. In the GitHub repository, open **Settings > Secrets and variables > Actions** and add two
   repository secrets:
   - `CLOUDFLARE_API_TOKEN`: the token
   - `CLOUDFLARE_ACCOUNT_ID`: the account ID

### 7. Go live

Merge your work into `main` and push. GitHub runs every check and, if they all pass, deploys.
From then on every push to `main` does the same. `npm run deploy` still works from your machine
whenever you want it.

### 8. Rate limiting

The Worker allows one address five messages a minute. That limit is set in
[wrangler.jsonc](wrangler.jsonc) and needs nothing from you.

If a deploy is ever refused with an error that names `ratelimits`, delete that block from
`wrangler.jsonc` (the form works without it) and set a rule in the dashboard instead. Under the
domain's **Security > WAF > Rate limiting rules**, create a rule where the URI path equals
`/api/contact`, counted by IP address, that blocks after 3 requests in 10 seconds. The free plan
allows one such rule. You can also add it alongside the Worker's own limit.

### 9. Turn off the old site

Do this last, once the new site is live on your domain.

1. In the GitHub repository, open **Settings > Pages**.
2. Under **Build and deployment**, set the branch to **None** and save. (The **Unpublish site**
   entry in the menu at the top of that page does the same.)
3. If the repository's **About** panel links to the old address, change it to the new one.
4. The `gh-pages` branch is no longer used and can be deleted.

Links to the old address stop working at that point.

## Security notes

- **Nothing about a visitor is kept.** The site has no analytics and no cookies of its own, and
  the Worker stores and logs nothing. Cloudflare's Worker logs are turned off in
  `wrangler.jsonc`.
- **Headers.** [public/\_headers](public/_headers) tells Cloudflare to send the security headers
  with every file. It also says how long a browser may keep each kind of file: the built files
  and the copies of your pictures for good, because their names change whenever their contents
  do, and the background art for a day. None of this applies under `npm run dev`.
- **Content Security Policy.** After each build, [scripts/postbuild.mjs](scripts/postbuild.mjs)
  writes a policy into every page: the site's own files, the scripts built into that page
  (each named by its fingerprint), Turnstile, and nothing else. Inline styles and `eval` are not
  allowed.

What that policy cannot do, because the pages are files and not answers written per request:

- It allows any script file served from the site's own address, where a server could allow
  exact scripts with a one-time password per request.
- It allows Turnstile by host name (`challenges.cloudflare.com`), since Cloudflare changes those
  files itself.
- It travels inside the page, so it cannot report violations anywhere, and the rule against the
  site being framed is sent by `_headers` instead.
- It does not enforce Trusted Types.

A policy that travels inside the page also has a cost in speed: Chrome does not look ahead for
files to fetch while such a page is still arriving. Each page's head therefore names the picture
the page opens on, so that picture is fetched at once all the same.

The `Strict-Transport-Security` header covers the site's own host name only. Add
`includeSubDomains` in `public/_headers` once you know every subdomain will use HTTPS.

## Where things are

| Folder            | What is in it                                                       |
| ----------------- | ------------------------------------------------------------------- |
| `content/`        | Everything you edit: settings, projects, timeline, pictures         |
| `src/app/`        | The pages, the design tokens (`globals.css`) and the icons          |
| `src/components/` | The parts the pages are built from                                  |
| `src/lib/`        | Reading the content, the filters, the map's geometry                |
| `worker/`         | The contact-form Worker                                             |
| `scripts/`        | Build steps: the background art, picture resizing, the policy above |
| `e2e/`            | Browser tests                                                       |
| `public/`         | Files served as they are: the résumé and `_headers`                 |

`/styleguide` shows every component on one page. It is not linked from the site and search
engines are asked not to list it.

## Licence

The code is under the [MIT licence](LICENSE). The typeface, Archivo, is under the
[SIL Open Font License](src/fonts/Archivo-OFL.txt).
