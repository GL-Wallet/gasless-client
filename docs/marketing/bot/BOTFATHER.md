# Bot setup in @BotFather

What the code and the Bot API already do, and the few things only you can click in @BotFather.
Do this once per bot: the dev bot (@gasless_dev_bot) and the prod bot.

## Profile photo first

Use `profile-640.jpg` (= `avatar-options/A-black.jpg`, the option the owner picked: black #0B0B0F, the
original GAS|LESS logo, gold stars). It is already set on the dev bot through the Bot API.

## Already automatic (no action)

The backend sets these on every start (`BotProfileService`; turn off with `TELEGRAM_BOT_PROFILE_SYNC=off`):

- Commands in en/ru/uk: /start, /wallet, /send, /receive, /exchange, /rewards, /help.
- Description and short description in en/ru/uk.
- The default menu button "Wallet" opening the Mini App. On /start each chat gets it in the user's
  language: "Wallet" / «Кошелёк» / «Гаманець».

The profile photo can be set through the Bot API (`setMyProfilePhoto`, JPG only). It is set on the dev bot.
For the prod bot, either run the command below with the prod token (you run it, not an agent) or upload
the photo in BotFather (step 1).

```sh
curl -s "https://api.telegram.org/bot$PROD_TOKEN/setMyProfilePhoto" \
  --form-string 'photo={"type":"static","photo":"attach://p"}' \
  -F "p=@docs/marketing/bot/profile-640.jpg;type=image/jpeg"
```

## Files

| File | Where it goes |
|---|---|
| `profile-640.jpg` (or `.png`) | Bot profile photo, 640×640 |
| `description-640x360.png` | Description picture (shown in the empty chat before /start) |
| `splash-icon.svg` (`splash-icon.png` fallback) | Mini App loading-screen icon |
| `welcome-en/ru/uk.jpg` | Sent by the bot on /start (bundled in the backend, nothing to upload) |

Loading-screen colours: light `#efeff4`, dark `#000000` (what the app paints first in `index.html`, so no flash).
The splash icon is a self-contained #0B0B0F tile, so it reads on both. `avatar-options/` keeps the 4 candidates and `sheet.png`.

## Click steps

Open @BotFather, send `/mybots`, choose the bot. Then:

1. **Profile photo** (only if not set through the API): *Edit Bot* → *Edit Botpic* → send `profile-640.jpg`.
2. **Description picture**: *Edit Bot* → *Edit Description Picture* → send `description-640x360.png`
   (as a photo, not a file). There is no Bot API method for this.
3. **Main Mini App** (needed for invite links `t.me/<bot>?startapp=…` and the "Open App" button in the profile):
   *Bot Settings* → *Configure Mini App* → *Enable Mini App* → send the Mini App URL
   (dev: `https://ui-production-1bbba4c9.up.railway.app/`; prod: the prod UI URL).
4. **Loading screen**: *Bot Settings* → *Configure Mini App* → *Edit Loading Screen* →
   *Icon*: send `splash-icon.svg` (or the PNG if the SVG is refused);
   *Light background* `#efeff4`; *Dark background* `#000000`; leave the icon colour as is.
5. **Inline mode** is not needed (Invite uses a share link).
6. Do NOT rename the bots here. The prod bot keeps its name; the dev bot is named "Gasless".

## Prod checklist (when release/money-trust deploys)

- The welcome, commands, descriptions and menu label go live with the deploy (no BotFather work).
- If the prod bot's menu button is not a web_app button yet, set `TELEGRAM_WEBAPP_URL` on the prod api
  service (otherwise the welcome shows only the Invite and Help buttons).
- Set `TELEGRAM_APP_LINK=https://t.me/GaslessWalletBot/wallet` on the prod api so the bot's invite links
  match the ones the app shares. Optional: `TELEGRAM_SUPPORT_URL=https://…` adds a Support button to /help.
- Steps 1–4 above for the prod bot.
