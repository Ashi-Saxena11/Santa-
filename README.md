# Secret Santa 3D

Node 20.12+ (for `.env` loading). Run `npm install` once; the server's only dependency is the `mongodb` driver. The 3D scene is a React Three Fiber app built once into `public/build/scene.js`.

```
npm install           # first time only (build tools)
npm run build         # after changing src/scene.jsx
node server.js        # http://localhost:5173  (PORT env var to change)
```

- `/` sign in: the server checks the username and password with the Beats login API (`https://majestic-api.interiorcompany.com/api/User/BeatsLogin`, appType `TDD`). Set `LOGIN_URL` in `.env` to point it somewhere else.
- Local testing without a Beats account: set `DEV_LOGIN="user:password"` in `.env` to sign in as an admin ("Syme Dev") without calling the API. It is off unless set, and only ever accepted from this machine (localhost, not through a proxy).
- Signing in before the draw adds you as a participant.
- The admin signs in as `syme001` with the password in `ADMIN_LOGIN` (checked by this server, not the Beats API) and lands on `/admin` (participant count and list, remove people, run or reset the draw). To change admins: `ADMIN_USERS="syme001,other" node server.js` (usernames or employee IDs). The API's own isAdmin flag is ignored.
- Everyone else lands on `/reveal` to unwrap their match. Pairings stay hidden, even from admins.
- The journey on `/reveal`, before the draw: (1) Santa’s rulebook, a gifting guide of do’s and don’ts (personalise it; no last-minute Blinkit dash; …), (2) six questions (alter ego, what they love, gift style, colour palette, their drink, what to avoid; number keys pick an option), then an optional wish and a nickname for the gift tag, (3) "You have been added to the list!". Answers are saved per person in `data.json` (`prefs`) and can be edited until the draw, which freezes them. Admins see "Picks in" / "No picks" next to each name.
- After the draw, unwrapping shows the person you give to, their answers and wish, "Make it theirs" tips (their nickname, colours, gift style) and five gift ideas matched to them. The guide, questions and gift ideas live in `public/js/gifts.js` (the server checks answers against the same file).
- Data is kept in MongoDB when `MONGODB_URI` is set (in `.env`, which is gitignored; see `.env.example`). It goes in the `participants` and `meta` collections of the `MONGODB_DB` database (default `secret_santa`). The first start against an empty database imports `data.json`. Without `MONGODB_URI`, the app falls back to `data.json` next to `server.js`. Sessions are in memory (a restart signs people out).
- When you deploy, set `MONGODB_URI` on the host and allow the host's IP in Atlas under Network Access.
- The draw needs at least 3 people. It makes one loop, so nobody gets themselves.

## 3D scene and branding

- `src/scene.jsx` (built into `public/build/scene.js`): a Lusion-style physics pile of glossy gifts, baubles, candy canes, stars and the product logos, held together in zero gravity. The cursor shoves it around with a light streak.
- Santa stands in front with his sack. The product logo tiles float in two columns either side of Santa (they drift aside from the cursor); a few smaller Christmas goodies drift far behind them. On a loop Santa flies to each logo, grabs it and drops it in the sack. Once all are in, he reaches in and pulls out a gold "MERRY CHRISTMAS", with confetti in the brand colours and a "Secret Santa" title, then puts it back and the sack spits the logos out; they float back to their places and the loop starts again.
- The home page is one screen with no scrolling. Six dots in the brand colours fill as Santa bags each product; once MERRY CHRISTMAS is out, the Sign in button appears and opens the sign-in card. (If the 3D can't run, or the user prefers reduced motion, the button appears anyway, after 45 s or 1.5 s.)
- Signing in blasts the pile and spells "HI <first name>"; the admin draw crushes and bursts it; unwrapping drops the match's first name in gold.
- Change the products in `public/js/config.js` (`PRODUCTS`): name, logo image (in `public/logos/`), brand colour and scene line. Rebuilding isn't needed for that. A plain string still works and becomes a 3D word.
- People who set "reduce motion" get a still pile: no flying logos, tilting or sweeping light.
- `public/models/santa.glb`: "Santa Claus" by J-Toastie (https://poly.pizza/m/WQP3xjYjPy), licensed CC-BY 4.0. The on-page credit line was removed on request, so this README is now the only credit; CC-BY asks for credit where people can reasonably see it.
- `src/helvetiker_bold.typeface.json`: the three.js Helvetiker font (MIT), used for the 3D words. Only English letters render in 3D; other scripts still show in the page text.
- The page fonts load from Google Fonts.

## Deploying to Vercel

- `vercel.json` builds the 3D scene (`npm run build`), serves `public/` as static files and sends every `/api/*` request to `api/index.js`, which runs the same code as the local server (`app.js`).
- In the Vercel project settings, add the environment variables `MONGODB_URI` and `MONGODB_DB` and `ADMIN_LOGIN` (the organiser sign-in, `user:password`). Don't set `DEV_LOGIN` there; it only works from localhost anyway.
- In MongoDB Atlas under Network Access, allow `0.0.0.0/0`, because Vercel's servers don't have fixed IPs.
- Sign-ins are stored in MongoDB (`sessions`, deleted automatically when they expire), so they survive restarts and work across Vercel's many short-lived copies.
