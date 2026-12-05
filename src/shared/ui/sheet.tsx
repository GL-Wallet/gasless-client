/**
 * @deprecated There is ONE sheet in the app: `./floating-sheet` (GLASS-AND-LIFE H:
 * "a single shared FloatingSheet wrapper over TGUI Modal; check-kit bans other sheet
 * implementations").
 *
 * This module used to own a second sheet chrome: a raw `fixed inset-0` overlay with
 * its own scrim colour, and a header with a 36 pt filled close button. That broke two
 * sheet rules — the scrim belongs to the sheet (one lifecycle, one fade, the tab bar
 * steps aside through it), and the close control is a 44 pt glass circle.
 *
 * Nothing imports it any more. It now only re-exports the sanctioned component under
 * the old names, so a stale import cannot bring the hand-rolled overlay back.
 */
export {
  FloatingSheet as Sheet,
  FloatingSheetClose as SheetCloseButton,
  FloatingSheetScrim as SheetOverlay,
} from './floating-sheet'
