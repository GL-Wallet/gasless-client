# Sticker per moment

This file says which sticker each app moment shows and why. The source, licence risk and
file sizes are in [ASSETS.md](ASSETS.md). The rendering and player rules are in spec
[011](../specs/011-visual-direction.md).

Status: curated 2026-12-04 and **awaiting owner approval**. No screen is wired yet.

## How the picks were made

- **Pool.** The pool is the full SpaceUI Telegram animated catalog: 631 entries, or 564
  without flags (`usespaceui/emoji`, `src/types/emoji-catalog.ts`, `TELEGRAM_ANIM_CODEPOINTS`).
  Each moment has 3 candidates. All 76 candidate files returned HTTP 200 from the CDN and
  are animated (27-45 frames).
- **Animation check.** Each candidate was downloaded once, and 6 frames from across its
  loop were compared. The question was whether the motion supports the moment:
  - a calm loop for waiting states;
  - a burst for success;
  - a gentle motion for errors, never an alarming one.
- **Rules:**
  - Recoverable errors use 🤔 or 😕.
  - An unknown outcome (the money may already be sent) uses the calm ⏳. It never uses a
    scared face.
  - No money-falling or casino-like emoji on a loss.
  - Losses and failures use faces that are calm, never playful.
- **Consistency:**
  - Faces carry feelings: privacy, errors, waiting for the user.
  - Objects carry things: keys, money, mail, tools.
  - Owner, 2026-12-04: no ✅ check art anywhere ("I don't like that check icon"). Success
    moments get an object per meaning: 🔐 secured, 🎉 money done, 🏆 setup complete, 💝 a
    gift claimed (🎁 is not on the CDN), 🤝 connected. All play once at 120 pt, then rest,
    and pop in with the M6 spring.
  - (Superseded) ✅ was the one "done" mark, used for every confirmed result. 🎉 is kept for the bigger
    wins (wallet ready, check claimed).
- **Cultural neutrality.** Each pick was checked for en, ru and uk users. Rejected for that
  reason:
  - 👌 OK hand (an insult in some regions, and a hate-symbol meme);
  - 🫡 saluting face (military meaning);
  - 🕊 dove (political meaning);
  - 💱 currency exchange (its animation shows a TON logo, wrong for a TRON wallet);
  - 🙏 folded hands and 🫴 palm up (both read as begging in ru/uk);
  - 🤑 money-mouth (casino), 🪙 coin (coin toss);
  - emoji with English text (🎟, 🎫, 📆).
- **Size.** The set uses 23 distinct files. Moments with the same meaning reuse a file.
- **Still frame.** The still (the poster and the reduced-motion image) is always frame 0, and
  every play starts from frame 0. Some loops pass through frames that read wrong out of
  context (🔐 open, 🔑 edge-on, 💌 without its heart, ⚡ breaking up), so never pick a
  mid-loop frame as a still.
- **Design review.** A second reviewer changed 7 picks: `welcome`, `faceId`, `activityEmpty`,
  `rewardEarned`, `requestCreate`, `requestReceived` and `checkExpired`. It also changed the alts
  for `depositReceived` and `offline`. The reasons are in the table.

## Decisions

The 3 candidates for each moment are the pick, the alt and the "also considered" column.
The alt is the owner's one-line swap if the pick is rejected.

| Moment (`STICKER_FOR` key) | Job and emotion | Pick | Alt | Also considered | Why the pick |
|---|---|---|---|---|---|
| **Onboarding** | | | | | |
| `welcome` (hero) | First impression: send USDT without the fee hassle. Light, optimistic. | 🚀 rocket | 💸 1f4b8 | 👋 1f44b | Fast and forward-looking. 💸 was dropped here because "money with wings" is the idiom for money flying away (en and ru/uk "деньги улетели"), a poor first impression for a wallet. |
| `createOrImport` | Choose a new wallet or bring an existing one. Neutral, inviting. | 🔑 key | 👋 1f44b | 🗝 1f5dd | The key means "your wallet" for both choices. It turns in a lock: a small, clear motion. |
| `passcodeIntro` | Explain why the app needs a passcode. Safe, reassuring. | 🔐 locked-with-key | 🤐 1f910 | 🤫 1f92b | Lock plus key reads as "protected" at once, and stays an object so it doesn't feel nervous. |
| `passcode` | The user types a secret. Private, playful. | 🙈 see-no-evil | 🫣 1fae3 | 🤫 1f92b | "We're not looking" is the joke users know from Telegram. The peek-and-cover loop is gentle. |
| `passcodeWrong` | Wrong passcode, so try again. Light, never scolding. | 🤔 thinking-face | 😬 1f62c | 🙃 1f643 | A recoverable error, so it gets the same 🤔 as other recoverable errors. 😬 is the alt if the owner wants more of an "oops". |
| `faceId` | Turn on Face ID or Touch ID. Safe, effortless. | 🔐 locked-with-key | 😎 1f60e | 🧐 1f9d0 | The key unlocks and relocks: "your face opens your wallet". It reuses the passcode file. 😎 was dropped because sunglasses hide the face that is being scanned. |
| `unlock` | Unlock "Enter passcode" (64 pt, above the title). Calm, locked. | 🔐 locked-with-key | 😎 1f60e | 🧐 1f9d0 | The key unlocks and relocks: "your face opens your wallet". It reuses the passcode file. 😎 was dropped because sunglasses hide the face that is being scanned. |
| `seedIntro` | The recovery phrase is a secret: keep it safe. Serious but friendly. | 🤫 shushing-face | 🗝 1f5dd | 🔐 1f510 | "Shh, tell no one" is the exact message, and the face makes it personal. |
| `seedReveal` | The phrase is on screen; write it down and tell no one. | 🤫 shushing-face | ✍️ 270d | 📝 1f4dd | Reuses the 🤫 from `seedIntro`. The secret matters more than the writing. ✍️ is the alt if the owner prefers "write it down". |
| `seedCheckSuccess` | The phrase is checked and correct: the wallet is secured. | 🔐 locked-with-key | 🗝 1f5dd | 💯 1f4af | Owner rejected ✅. Backed up means "secured": the closed lock with its key, at rest on the locked frame. |
| `import` | Restore an existing wallet. Familiar, calm. | 🔑 key | 🗝 1f5dd | 📥 1f4e5 | The same key as the choice screen. 🗝 old key is the alt if import should look different from create. |
| `addToHome` (hero) | Add the Mini App to the Home Screen. Practical. | 📲 mobile-arrow | 📱 1f4f1 | 🏠 1f3e0 | The arrow into the phone is literally "add to phone". The phone shows an incoming message. |
| `walletReady` (hero) | Setup complete (checklist all done). Achievement. | 🏆 trophy | 🚀 1f680 | 🥇 1f947 | Owner: setup complete gets a 🏆 or 🚀. The trophy reads as "done, well done" without a party. |
| **Send** | | | | | |
| `sendAmount` | Idle: enter an amount. Calm, ready. | 💸 money-with-wings | ✈️ 2708 | 📤 1f4e4 | Same file as `welcome`: money ready to fly. |
| `sendRecipientEmpty` | Send, "Send to" step with no recent recipients: paste or scan. | 💸 money-with-wings | ✈️ 2708 | 📤 1f4e4 | Same file as `sendAmount`: the same send, one step later. |
| `insufficientFunds` | The balance is too low. Recoverable, mild. | 😕 confused-face | 🫤 1fae4 | 🤔 1f914 | A mild "hmm, not enough". Nothing has gone wrong yet, so no alarm. |
| `noTrxFee` | The fee or energy is missing. Explain it and offer the fix. | ⚡ high-voltage | 🤔 1f914 | 🪙 1fa99 | On TRON the fee is energy, and ⚡ says it in one glance. The flash is short; this is information, not an error. 🪙 was rejected: it reads as a coin toss and has English text. |
| `sending` | In progress: the money is on its way. Calm loop. | 💸 money-with-wings | ✈️ 2708 | ⏳ 23f3 | Money in flight. It reuses the send file, and the slow flap is fine for a wait of a few seconds. |
| `sent` | Sent success, confirmed on chain. Done, a small win. | 🎉 party-popper | 💸 1f4b8 | 👍 1f44d | Owner rejected ✅ and asked for 💸 or 🎉. 💸 is the in-flight sticker, so the hand-over from Sending to Sent would not change; 🎉 marks the end. |
| `outcomeUnknown` | The money may already be sent. Calm, patient, never scary. | ⏳ hourglass | 🔍 1f50d | ⌛ 231b | Flowing sand says "we're waiting for the network" without guessing the result. 🔍 is the alt for "we're checking". |
| `sendFailed` | Failed, and no money left the wallet. Calm, sorry, recoverable. | 😕 confused-face | 😔 1f614 | 🤔 1f914 | A gentle frown with no drama. Never ❌ or a falling-money emoji. |
| `networkError` | The network call failed, so retry. Light. | 🤔 thinking-face | 😕 1f615 | 😴 1f634 | The standard recoverable error. |
| **Receive** | | | | | |
| `depositWaiting` | The first deposit hasn't arrived yet; we're watching. Calm. | 👀 eyes | ⏳ 23f3 | 📥 1f4e5 | "We're keeping an eye out." The calm blink is fine for a long wait. |
| `depositReceived` | Money arrived. Happy. | 💰 money-bag | 🎉 1f389 | 🤑 1f911 | Coins burst out of the bag: a good burst, and only ever used on a gain. 🤑 was rejected (dollar eyes read as casino). |
| **Exchange** | | | | | |
| `exchangeInProgress` | The exchange is running. Calm wait. | ⏳ hourglass | ⌛ 231b | 💱 1f4b1 | The same calm wait as the other progress states. 💱 was rejected (its animation shows a TON logo). |
| `exchangeDone` | Exchange done. Confirmed. | 🎉 party-popper | 👍 1f44d | 💰 1f4b0 | Same money-success art as `sent`. |
| **Activity** | | | | | |
| `activityEmpty` | No history yet. Inviting, not sad. | 🌱 seedling | 📥 1f4e5 | 👀 1f440 | It grows from nothing: "your history starts here". 📥 was dropped because its loop fills the tray, which contradicts "empty". |
| **Rewards and invite** | | | | | |
| `inviteFriends` | Invite friends. Warm, personal. | 💌 love-letter | 📣 1f4e3 | 👋 1f44b | An invitation is a letter with a heart. 📣 is louder. |
| `rewardEarned` | A reward was earned. Joy. | 🎉 party-popper | 🏆 1f3c6 | 🥇 1f947 | A win, so it gets the burst. It reuses the 🎉 file to stay inside the file budget; 🏆 is the alt if rewards should look different. |
| **Payroll** | | | | | |
| `payrollIntro` | Pay a team in one batch. Business, calm. | 💼 briefcase | 🧑‍💻 1f9d1-200d-1f4bb | 📆 1f4c6 | Work and salaries. Papers come out of the case. 📆 was rejected (English month names). |
| `payrollDone` | The batch was paid. Done. | 🎉 party-popper | 👏 1f44f | 💯 1f4af | Same money-success art as `sent`. |
| **Requests and checks** | | | | | |
| `requestCreate` | Ask someone to pay you. Friendly. | 📨 incoming-envelope | 🫴 1faf4 | 🤲 1f932 | A request is a message that arrives. 🫴 and 🙏 were rejected: in ru/uk an outstretched palm reads as begging ("с протянутой рукой"). |
| `requestReceived` | Someone asks you to pay. Neutral. | 📨 incoming-envelope | 💬 1f4ac | 🫴 1faf4 | The same request, seen from the other side. It never shows a hand asking the user for money. |
| `requestPaid` | The request was paid. Done. | 🎉 party-popper | 🤝 1f91d | 👍 1f44d | Same money-success art as `sent`. |
| `checkCreate` | Create a check or gift link. A gift, warm. | 💌 love-letter | 📨 1f4e8 | 🎟 1f39f | Money in an envelope with a heart. The ticket emoji were rejected (English text, "ADMIT ONE"). |
| `checkClaimed` | The check was claimed. A gift landed. | 💝 heart-with-ribbon | 🎊 1f38a | 🥳 1f973 | Owner asked for 🎁, which is not on the CDN; the ribboned heart is the gift. |
| `checkExpired` | The check expired and the money returned. Calm, matter-of-fact. | 📥 inbox-tray | ⏳ 23f3 | 🫥 1fae5 | "The money came back to you." ⏳ was dropped here so that ⏳ always means "still waiting", never "finished". |
| **Wallets** | | | | | |
| `connectWallet` | Connect an external wallet. Trust. | 🤝 handshake | 👛 1f45b | 🔑 1f511 | Two parties agreeing. |
| `walletConnected` | Connected. Done. | 🤝 handshake | 👍 1f44d | 🔗 (404) | Owner rejected ✅; the connect handshake, now done. |
| **Notifications** | | | | | |
| `notificationsOptIn` | Turn on notifications for incoming money. Helpful. | 📥 inbox-tray | 📣 1f4e3 | 📨 1f4e8 | The arrow into the tray means "things arrive". There is no animated 🔔 on the CDN. |
| **Errors** | | | | | |
| `offline` | No connection. Calm, it will come back. | 😴 sleeping-face | 💤 1f4a4 | ☁️ 2601 | "The connection is napping": gentle and blameless. ☁️ was rejected (it turns into a cute kawaii face mid-loop, too playful for an error). |
| `maintenance` | We're doing maintenance. Back soon. | 🧰 toolbox | 🧑‍💻 1f9d1-200d-1f4bb | 🫡 1fae1 | The toolbox opens to show the tools: "fixing things". |
| `genericError` | Something went wrong, so retry. Light. | 🤔 thinking-face | 😕 1f615 | 🫤 1fae4 | The standard recoverable error. |
| **Security** | | | | | |
| `securityTip` | Advice on how to stay safe. Trust. | 🔐 locked-with-key | 💡 1f4a1 | 🧐 1f9d0 | The same lock as the passcode: "security". 💡 is the alt for a "tip" feel. |

Moments that must never show a sticker are the ones where money is at risk and the user
must act. Example: a send whose result needs a support check. They keep the plain
ErrorState from spec 002. `outcomeUnknown` above is only the calm "we're waiting" state.

## Files (23 distinct)

These files are in `public/stickers/tg/`. Each is 240 px, under 250 KB, and has a still
first frame under 10 KB:

rocket, money-with-wings, key, locked-with-key, see-no-evil, thinking-face, shushing-face,
mobile-arrow, party-popper, trophy, heart-with-ribbon, confused-face, high-voltage, hourglass, eyes,
money-bag, inbox-tray, seedling, love-letter, incoming-envelope, briefcase, handshake,
sleeping-face, toolbox.

To swap a pick for its alt:
1. Download the CDN file once.
2. Transcode it (see the recipe in ASSETS.md).
3. Add it to `STICKERS` and point the `STICKER_FOR` key at it.
4. Update this table.
