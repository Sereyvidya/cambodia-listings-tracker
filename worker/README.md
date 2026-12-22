# Hide service

Lets dad select listings on the published site's List view and hide them.
GitHub Pages can't save anything, so this tiny Cloudflare Worker (free tier)
keeps the list of hidden listing ids:

- The site filters them out as soon as a page loads (list and map).
- `apply_web_hides.py`, run by every scheduled update, marks them
  `hidden = 1` in `listings.db`, so they also stay off future publishes and
  the clean site. "Undo" on the site un-hides.

Hiding needs a passcode; anyone can see which ids are hidden (just numbers).

## One-time setup

1. Create a free Cloudflare account at https://dash.cloudflare.com/sign-up.
2. In this folder, sign in (opens the browser):

       npx wrangler login

3. Create the storage and paste the `id` it prints into `wrangler.toml`
   (replacing `REPLACE_WITH_KV_ID`):

       npx wrangler kv namespace create HIDES

4. Choose dad's passcode and store it as a secret (you type it; it isn't
   saved in any file):

       npx wrangler secret put PASSCODE

5. Deploy, and note the `https://listings-hide-service.<you>.workers.dev`
   address it prints:

       npx wrangler deploy

6. Put that address in `docs/assets/hide.js` (`const API = "..."`),
   commit and push. The "Select" button appears on the List page.

To change the passcode later, repeat step 4 (dad signs in again).

## Local testing

`worker/.dev.vars` holds `PASSCODE=...` for `npx wrangler dev --local`;
point `API` in hide.js at `http://localhost:8787` while testing and set it
back to `""` afterwards.
