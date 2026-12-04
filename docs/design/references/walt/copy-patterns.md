# Microcopy patterns: Telegram Wallet → Gasless (en, with ru/uk notes)

## Fee honesty: read this first
The brief says **the fee is paid in TRX**: about $1 for a USDT send, and 1.1 TRX for a TRX send to a never-used address (TRON account activation).

The gasless-ui skill (`copy.md`, `templates.md`) still says **"Fee about $1, paid in USDT. No TRX needed."**, and older research docs in the server repo say the same. These conflict. All strings below use **TRX**. `skill-patch.md` fixes the skill. The owner must confirm before release, because the positioning line changes too.

General rules for fee strings:
- The fee row is **always visible** before Continue. It shows a number, never "–".
- The format is the **TRX amount first, the USD value in brackets**: "3.6 TRX (about $1)". The USD value is approximate, so say "about".
- Never write "free", "zero fees", "no fees", "gasless = no fee" or "instant".
- If the user lacks TRX for the fee, say so **before** the confirm step, and offer "Get TRX".

---

## 1. Pattern catalogue

| # | Their pattern (paraphrased) | What it does | Gasless (en) | ru / uk notes |
|---|---|---|---|---|
| 1 | Receive title "Your Dollar address" | Owns the address ("your") and names the asset | **Your USDT address** · TRX tab: **Your TRON address** | ru "Ваш адрес USDT"; uk "Ваша адреса USDT" (адреса is feminine in uk). |
| 2 | "Send only **USDT** in **Tron Network**. Otherwise you might lose your funds." | Exact token + network in bold, consequence second | **Send only USDT on the TRON network (TRC-20). Other tokens or networks will be lost.** | Keep "USDT", "TRON", "TRC-20" untranslated and bold. ru "Отправляйте только USDT в сети TRON (TRC-20). Другие токены или сети будут потеряны." uk "Надсилайте лише USDT у мережі TRON (TRC-20). Інші токени чи мережі буде втрачено." |
| 3 | Info rows "Network · Tron (TRC20)", "Min deposit · 0.01 USDT", "Est. arrival time · Up to 1 minute" | Answers "where", "how little", "how long" before they ask | **Network** · TRON (TRC-20) / **Arrives in** · Usually under a minute / (only if enforced) **Minimum** · 0.01 USDT | "Usually under a minute" only when measured (copy.md rule). ru "Сеть · TRON (TRC-20)", "Зачисление · Обычно меньше минуты". uk "Мережа", "Зарахування · Зазвичай менше хвилини". |
| 4 | "Important to know" + 3 bullets (sanctioned exchanges, NFTs lost, double-check the address) | Risk list that is scannable, not a wall | **Important to know** · "Check the full address before sending. Funds sent to a wrong address can't be recovered." · "Only USDT and TRX are shown in this wallet. Other TRC-20 tokens won't appear." · "Deposits from sanctioned sources may be frozen by Tether." | Bullet 3 only if legal agrees. ru "Важно знать"; uk "Важливо знати". |
| 5 | Toast "Address is copied to clipboard." | Confirms an invisible action | **Address copied** (no full stop) | ru "Адрес скопирован"; uk "Адресу скопійовано". |
| 6 | Info strip "Your deposit will be credited as Dollars (USDT)." | Sets the outcome before the choice | Exchange: **You'll get TRX in this wallet.** · Batch: **Each person gets USDT at their own address.** | Neutral `Banner`, no icon colour. |
| 7 | Warning strip "Make sure to choose the correct network. The wrong network may result in lost tokens." | Error prevention at the choice | Send form hint under the address: **TRON addresses start with T.** Error: **This isn't a TRON address. Check that it starts with T and has 34 characters.** | ru "Адреса TRON начинаются с T."; uk "Адреси TRON починаються з T." |
| 8 | "Insufficient funds." in red + "⊕ Get USDT" | Error next to the cause, with a fix | **Not enough USDT.** link **Receive USDT** · **Not enough TRX for the fee. You need 3.6 TRX.** link **Get TRX** | Always say *which* token and *how much*. ru "Недостаточно USDT." / "Недостаточно TRX для комиссии. Нужно 3,6 TRX." uk "Недостатньо USDT." / "Недостатньо TRX для комісії. Потрібно 3,6 TRX." Use the decimal comma in ru/uk. |
| 9 | "1 USDT ≈ 45.05 UAH ⇅" under the amount | Live conversion with a unit swap | **≈ $25.00** under the amount; Exchange rate line **1 USDT ≈ 3.6 TRX** | "≈" not "~". ru/uk: "≈ 25,00 $" (symbol after the number in ru/uk locales; let Intl format it). |
| 10 | Disabled button "Choose Recipient…" | Shows the next step | BottomButton disabled **Continue** + hint **Enter an amount** / **Add a recipient** | Hint says why. Never only a disabled button. |
| 11 | "Review order" + inline spinner | Review before execute | Exchange: **Review** → confirm modal button **Get 36 TRX** | Amount in the button (copy.md rule 4). ru "Получить 36 TRX"; uk "Отримати 36 TRX". |
| 12 | Empty "No History Yet / Once you start making transactions, they will appear here." | Says what will appear and when | **No transactions yet** / **Your sends and deposits will show up here.** + button **Receive USDT** | Sentence case (theirs is Title Case: don't copy). ru "Пока нет транзакций" / "Здесь появятся ваши отправки и пополнения." uk "Ще немає транзакцій" / "Тут з'являться ваші надсилання та поповнення." |
| 13 | Chart empty "No data available." | Empty in place | (only if a TRX chart ships) **No price data yet** | |
| 14 | "Unlock 15% APY · Just one more step" + ring | Goal gradient | **Finish setup · 2 steps left** → page title **Finish setting up your wallet** | No rewards promise unless real. ru "Завершите настройку · осталось 2 шага"; uk "Завершіть налаштування · залишилось 2 кроки" (plural forms: use i18next `_one/_few/_many`). |
| 15 | Checklist rows "Walt created / Add your information / Set up passcode / Unlock 15% APY" | Done steps greyed, next step tappable | **Wallet created** · **Passcode set** · **Seed phrase backed up** · **Face ID / fingerprint on** · **First USDT received** | Past participles for done steps; the next step is an imperative ("Back up seed phrase"). |
| 16 | "Mind the source" modal + "Don't show again" + "Got it" | One-time risk notice | Fee notice (first send): **The network fee is paid in TRX** / **Each USDT send costs about $1 in TRX. Keep a little TRX in this wallet, or get it in one tap.** · buttons **Get TRX** (primary) / **Got it** · checkbox **Don't show again** | Got it ≠ OK (copy.md rule 3 allows "Got it" for acknowledgements: add it). |
| 17 | Bot welcome "Your all-in-one crypto app… Trusted by 150M users" | Value line + social proof | **Send USDT from your own TRON address. Fee about $1, paid in TRX.** + button **Open wallet** | No user count unless true and current. |
| 18 | "Earn up to $50 for inviting a friend / You'll get a bonus up to $50, plus 20% of all their points." | Concrete reward in the title | **Invite friends, earn {reward}** / **You get {reward} when a friend makes their first send.** | Use the real mechanics only. |
| 19 | "How it works" 1-2-🎁 | Conditions as steps | **1. Share your link** · **2. Your friend sends USDT for the first time** · **3. You both get {reward}** | |
| 20 | "Frequently asked" rows | Deflects tickets | **Questions** · "Why is the fee paid in TRX?" · "How long does a transfer take?" · "Can I use my existing TRON wallet?" | ru "Вопросы"; uk "Питання". |
| 21 | Terms line "By continuing you agree to Terms of Use." | Consent without a checkbox | **By continuing, you agree to the Terms.** (link: Terms) | |
| 22 | Settings footer "Notifications about transactions and security will always be delivered." | Explains what can't be turned off | **You'll always get notifications about your transactions and security.** | |
| 23 | Settings value in `after` ("On", "English", "UAH") | Current state visible | **On / Off**, language native name, **USD** | |
| 24 | Language rows "Українська / Ukrainian" | Native + English | Same pattern | Native name first. |
| 25 | "Open … in one tap / Add … to your Home Screen to instantly open the app." + Add / Hide | Habit prompt | **Open Gasless in one tap** / **Add it to your home screen.** · **Add to Home Screen** · **Hide** | Remove "instantly" (we avoid speed promises). |
| 26 | "Updating" above the cached balance | Status without a blank | **Updating…** | ru "Обновление…"; uk "Оновлення…". |
| 27 | Rate explainer modal with a tier table | Explains the variable rate | Get TRX quote: **Rate updates every 30 seconds.** (only if true) | |

---

## 2. Gasless string set (drop-in, en)

### Receive
| Key | en |
|---|---|
| receive.title.usdt | Your USDT address |
| receive.title.trx | Your TRON address |
| receive.warning | Send only **USDT** on the **TRON network (TRC-20)**. Other tokens or networks will be lost. |
| receive.warning.trx | Send only **TRX** or **USDT** on the **TRON network**. Other networks will be lost. |
| receive.copy | Copy address |
| receive.showQr / hideQr | Show QR code / Hide QR code (aria-labels for the icon button) |
| receive.share | Share address |
| receive.row.network | Network · TRON (TRC-20) |
| receive.row.arrival | Arrives in · Usually under a minute |
| receive.important.title | Important to know |
| receive.important.1 | Check the full address before sending. Funds sent to a wrong address can't be recovered. |
| receive.important.2 | This wallet shows only USDT and TRX. Other TRC-20 tokens won't appear. |
| toast.addressCopied | Address copied |

### Send
| Key | en |
|---|---|
| send.amount.fiat | ≈ ${usd} |
| send.max | Max |
| send.to.label | To |
| send.to.placeholder | TRON address or @username (when @username ships) |
| send.to.hint | TRON addresses start with T. |
| send.fee.row | Network fee · {trx} TRX (about ${usd}) |
| send.fee.newAddress | Network fee · 1.1 TRX (new address) |
| send.fee.why | Why TRX? The TRON network charges fees in TRX. |
| send.err.notEnoughToken | Not enough {token}. |
| send.err.notEnoughFee | Not enough TRX for the fee. You need {trx} TRX. |
| send.err.badAddress | This isn't a TRON address. Check that it starts with T and has 34 characters. |
| send.cta.continue | Continue |
| send.hint.enterAmount | Enter an amount |
| send.hint.addRecipient | Add a recipient |
| send.confirm.cta | Send {amount} {token} |
| send.confirm.total | Total · {amount} {token} + {trx} TRX fee |

The total never adds USDT and TRX into one number. Show both lines.

### Exchange (Get TRX)
| Key | en |
|---|---|
| exchange.pay | You pay |
| exchange.get | You get |
| exchange.balanceLink | Balance · {amount} USDT |
| exchange.strip | You'll get TRX in this wallet. |
| exchange.rate | 1 USDT ≈ {rate} TRX |
| exchange.cta.review | Review |
| exchange.confirm.cta | Get {trx} TRX |

### Empty, loading, errors
| Key | en |
|---|---|
| history.empty.title | No transactions yet |
| history.empty.body | Your sends and deposits will show up here. |
| history.empty.cta | Receive USDT |
| balance.updating | Updating… |
| balance.hidden.a11y | Balance hidden. Tap to show. |
| error.generic | We couldn't load this. Try again. (Error {id}) |
| error.offline | You're offline. Showing saved data. |

### Setup checklist
| Key | en |
|---|---|
| setup.row | Finish setup · {count} steps left |
| setup.title | Finish setting up your wallet |
| setup.step.created | Wallet created |
| setup.step.passcode | Passcode set |
| setup.step.backup.todo / done | Back up seed phrase / Seed phrase backed up |
| setup.step.bio.todo / done | Turn on Face ID or fingerprint / Face ID or fingerprint on |
| setup.step.deposit.todo / done | Receive your first USDT / First USDT received |

---

## 3. ru / uk notes (general)
- **Plurals:** ru and uk need `_one`, `_few`, `_many` forms (i18next handles them with `count`). "1 шаг / 2 шага / 5 шагов"; uk "1 крок / 2 кроки / 5 кроків".
- **Number format:** use `Intl.NumberFormat(locale)`: ru/uk use the decimal comma and a narrow no-break space for thousands ("1 234,56"). Token tickers stay Latin.
- **Formality:** ru uses "вы" without a capital (product tone, not a letter); uk uses "ви".
- **Length:** ru/uk strings run 20–35% longer. Info-row labels must fit 360 px: prefer "Сеть" / "Мережа" over longer forms, and allow `Cell` `multiline` for the warnings.
- **Fee:** ru "Комиссия сети · 3,6 TRX (около $1)"; uk "Комісія мережі · 3,6 TRX (близько $1)". Never "бесплатно" / "безкоштовно".
- **Gender in uk:** "адреса" is feminine: "Адресу скопійовано", "Ваша адреса". In ru "адрес" is masculine: "Адрес скопирован".
