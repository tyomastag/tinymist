# TinyMist UI design

The interface belongs in the same hand-drawn world as the map. Give cards and controls dark ink outlines, rounded corners, and a solid shadow. Combat, the character sheet, the bag, and messages share the same visual language.

## Palette and depth

| Role | Token | Color |
| --- | --- | --- |
| Ink outline and shadow | `--ink` | `#090b0d` |
| Panel | `--surface-solid` | `#12161b` |
| Card | `--parchment-card` | `#242a2e` |
| Primary text | `--text-main` | `#ede9df` |
| Muted text | `--text-muted` | `#8e9a95` |
| Selection and positive effects | `--accent-mint` | `#9ef7c8` |
| Timer, rank, and reward | `--accent-amber` | `#f4c96b` |
| Damage and danger | `--accent-red` | `#dc5c5c` |
| Keyboard focus | `--accent-blue` | `#7ab8e8` |

Use `.comic-card` for cards, `.btn` with an existing variant for actions, and `.tabs` / `.tab-btn` for tabs. Use a 2 px ink outline and a 3 px shadow beneath buttons and slots. A pressed button shifts down 2 px. Use a 10–14 px radius for cards and slots and about 20 px for major panels.

## Typography and states

Use the system UI font. Use weight to distinguish headings, actions, and item names. Use monospace for timers, HP, counts, and stats. A selected move or item gets a mint inset outline over a solid graphite fill. Keep the blue keyboard focus ring distinct from selection. Dim disabled actions. Pair red damage or urgency with a number or label.

Use clear, short English for actions. Save dark-fantasy tone for names, lore, and world events, not instructions. Match the names used elsewhere in the game and check longer copy at phone widths.

## Shared components

Check `game-ui.js`, `game-ui.css`, and the base HTML classes before adding a component. Use `TinymistUI.tabs` for category switches. Combat, trade, and messages share `.game-overlay` and the scrollable `.game-panel`.

Use `TinymistUI.itemCard` for crafting, character gear, inventory, loot, and trade. Keep the solid graphite tile and raised rank badge. The rank badge retains its color when selected. The screen owns layout and surrounding labels; the catalog owns the item name, description, and slot.

## Screens

- **Combat:** Two graphite-framed portraits, visible HP, large move buttons, and a separate log. Use the same card and item treatment for results. Use the light `.btn-primary` for the main action.
- **Character:** Animated ghost in the middle, gear at the sides, and stats below. Label equipment slots. Opening a filled slot shows the item's name, rank, and effects. Empty slots keep the same shape but show a muted category icon.
- **Bag:** Regular grid with empty slots, counts, and equipped markers. Put the full item name and action in the selected-item card; preserve the rank badge color.

Check at 320 and 390 px. Short viewports must still be able to scroll panels and long battle logs. Portraits honor reduced motion.
