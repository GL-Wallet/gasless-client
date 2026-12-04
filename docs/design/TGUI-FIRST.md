# TGUI first, Walt as the pattern (owner rule, 2026-12-04)

The owner said: "use more tg ui, more walt inspiration". Today the whole feat/tgui branch has only 19 imports from `@telegram-apps/telegram-ui`; custom divs dominate. That is why the UI reads as "web page", not Telegram.

## Rules
1. **TGUI component first.** If TGUI has the component, use it. Custom markup is allowed only for things TGUI lacks (balance hero, amount keypad, QR, illustrations), and then built from TGUI tokens (`--tgui--*`) and Typography.
2. **Typography only via TGUI:** `LargeTitle`, `Title`, `Headline`, `Text`, `Subheadline`, `Caption`. No ad-hoc font sizes.
3. **Colours only from the Telegram theme or TGUI variables.** The accent goes on links and buttons only, never on titles.
4. **Native controls:** MainButton and SecondaryButton for the primary CTA, BackButton for back, SettingsButton, haptics on taps, and the native popup or `Modal` for confirmations.
5. **Platform-aware:** `AppRoot platform` follows the Telegram platform (ios/base), so Android looks Material-ish and iOS looks iOS.

## Component map
| Need | TGUI |
|---|---|
| Grouped lists, settings, asset rows, history | `List` + `Section` (header/footer) + `Cell` (`before` Avatar/IconContainer, `after`, `subtitle`, `description`) |
| Token or contact icon | `Avatar`, `AvatarStack`, `IconContainer` |
| Empty, error, success, intro screens | `Placeholder` (header, description, action) plus an illustration slot |
| Sheets (hubs, confirm, pay, pickers) | `Modal` (with `ModalHeader`) |
| Toasts ("Copied", "Sent") | `Snackbar` |
| Loading | `Skeleton`, `Spinner`, `CircularProgress` |
| Selection | `SegmentedControl`, `TabsList`, `Chip`, `Selectable`, `Radio`, `Checkbox`, `Switch` |
| Inputs | `Input`, `Textarea`, `PinInput` (passcode!), `Select`, `Multiselect` |
| Action rows (Send/Receive/Exchange) | `InlineButtons` + `InlineButtons.Item` (Walt-style circle actions) or `IconButton` |
| Promos and notices | `Banner`, `Card`, `Blockquote` |
| Progress or flows | `Steps`, `Timeline` (tx status: signed, broadcast, confirmed), `Progress` |
| Seed reveal | `Spoiler` (tap to reveal) |
| Bottom navigation | `Tabbar` |
| Scrollers | `HorizontalScroll` |
| Text badges | `Badge` |
| Pressable custom areas | `Tappable` |

## Walt patterns to mirror (structure, not artwork)
- **Home:** centred Total Balance plus "+", 3 circle actions, asset cards, a history sheet (see `references/walt/home-target-owner.png`).
- **Every action opens a method hub as a `Modal`, with a list of `Cell`s** (icon, title, subtitle):
  - Send: address / @username / check / batch;
  - Receive: crypto / request / claim / from an exchange.
- **Amount screens:** a big centred amount with the currency switch below, a balance hint ("Max"), and the MainButton.
- **Confirm:** a `Section` with Recipient, Network, Fee and Total cells; the MainButton "Confirm and send".
- **Result:** a `Placeholder` with a sticker (sending → done), a `Timeline` of steps, and "Done" / "View in explorer".
- **Settings or More:** a classic `List` of `Section`s with coloured `IconContainer` squares, like Telegram Settings.
- **Asset detail:** big amount, actions, history `Section`.
- **Onboarding:** full-bleed illustration, title, subtitle, MainButton, and a secondary text button.

## Gate
The UI-SCORE judges check category 3 ("Telegram-native look") against this file. A screen with custom markup where a TGUI component exists loses points. Each report lists TGUI imports before and after.
