# Changelog

## Unreleased

### Removed

- The npm package files, TypeScript definitions, tests and CI workflow, to keep Chirp a plain HTML, CSS and JavaScript project. The library behaves the same in the browser. The removed files are still available in the `v3.0.0` tag.

## 3.0.0 (2026-12-24)

Versions 1.0.0 and 2.0.0 were releases of [Butterup](https://github.com/dgtlss/butterup), which Chirp is forked from.

### Upgrading

**Text is no longer parsed as HTML.** `title`, `message` and button text are now plain text, because parsing them as HTML allowed script injection. Move trusted HTML to `customHTML`. Chirp logs a console warning when one of these fields looks like HTML.

**Clicking a toast button closes the toast.** Set `keepOpen: true` on a button to leave its toast open, or restore the old behaviour everywhere:

```js
chirp.options.closeOnButtonClick = false;
```

**CSS class names changed.** Classes now start with `chirp-` so they don't clash with your page or with Tailwind. Types, themes and positions are data attributes. See [renamed classes](#renamed-classes).

**`maxToasts` removes toasts that never expire last.** The oldest toast that would expire on its own is removed first. This stops a pending promise toast from being pushed out before its result is shown.

Smaller changes to check for:

- Each position has its own stack, so a new toast no longer moves the open ones.
- Dismissable toasts have a close button. The toast itself is no longer focusable, so `Enter` works on the focused button instead of dismissing the toast.
- The internal `chirp.getRack()`, `chirp.updatePromiseToast()` and `chirp._dedupeMap` are gone. Use `chirp.update()` to change an open toast.

### Renamed classes

| Before 3.0                                         | 3.0                                                  |
| -------------------------------------------------- | ---------------------------------------------------- |
| `.chirptoast`                                      | `.chirptoast` (unchanged)                            |
| `.chirptoast.success`, `.error`, `.warning`, `.info` | `.chirptoast[data-type="success"]`, and so on      |
| `.chirptoast.glass`, `.brutalist`                  | `.chirptoast[data-theme="glass"]`, and so on         |
| `.chirptoast.dismissable`                          | `.chirptoast.chirp-dismissable`                      |
| `#chirpToaster`, `.toaster`                        | `.chirp-toaster`                                     |
| `.toaster.top-right`, and so on                    | `.chirp-toaster[data-position="top-right"]`          |
| `#chirpRack`, `.rack`                              | `.chirp-rack`                                        |
| `.icon`                                            | `.chirp-icon`                                        |
| `.notif`                                           | `.chirp-body`                                        |
| `.desc`                                            | `.chirp-content`                                     |
| `.title`, `.message`                               | `.chirp-title`, `.chirp-message`                     |
| `.toast-buttons`, `.toast-button`                  | `.chirp-buttons`, `.chirp-button`                    |
| `.toast-button.primary`, `.secondary`              | `.chirp-button.chirp-primary`, `.chirp-secondary`    |
| `.toast-progress`                                  | `.chirp-progress`                                    |
| `.toast-exit`                                      | `.chirp-exit`                                        |
| `.animate-spin`, `.sr-only`                        | `.chirp-spinner`, `.chirp-sr-only`                   |
| `.upperstack`, `.lowerstack`, `.fadeOutToast`, `.toast-enter`, `.toastDown`, `.toastUp`, `.has-progress` | Removed |

If you only changed colours, the [`--chirp-*` properties](readme.md#styling) are usually simpler than new selectors.

### Added

- `duration` per toast, including `Infinity`
- `chirp.update()` to change an open toast
- `successMessage` and `errorMessage` can be functions
- `duration` and `dismissable` options for `chirp.promise()`
- `chirp.options.closeOnButtonClick` and `chirp.options.labels`
- Timers pause on hover and keyboard focus
- Announcements through `document.ariaNotify()`, with a live-region fallback
- Colours as CSS custom properties
- TypeScript definitions, minified files and an ES module build

### Fixed

- Promise toasts no longer disappear before the promise settles
- Refreshing a deduped toast extends its time
- `onTimeout` no longer fires after a manual dismiss
- Toast buttons work with the `Enter` key
- Toasts created in the same millisecond get different IDs
- The loading spinner is a ring, not a solid dot
- Glass and brutalist themes work in dark mode
- Toasts fit narrow screens
- Type colours no longer override high contrast mode
- Chirp no longer adds `el`, `ICONS` and `ANIM_DURATION` to the global scope
- `onDespawn` fires for toasts removed by `maxToasts`
- Errors thrown in callbacks are reported instead of hidden
