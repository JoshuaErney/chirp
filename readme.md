# 🐦 Chirp

##### Last Updated: 12/24/2026

A lightweight, dependency-free toast notification library built with vanilla JS and modern CSS. Forked from [Butterup](https://github.com/dgtlss/butterup) and rebuilt for simplicity, accessibility, and modern browser standards.

---

## Features

- Zero dependencies — vanilla JS and modern CSS only
- Accessible — screen reader announcements, keyboard dismissal, focus management, timers that pause on hover and focus
- Dark mode support via `prefers-color-scheme`
- Reduced motion support via `prefers-reduced-motion`
- Windows High Contrast mode support via `forced-colors`
- Progress bar countdown with CSS custom properties
- Deduplication — repeated toasts update in place instead of stacking
- Global `onToast` and `onDespawn` callbacks for analytics and logging
- Multiple toast types: `success`, `error`, `warning`, `info`
- Multiple themes: `glass`, `brutalist`
- Promise-based toasts for async workflows
- Update any open toast in place with `chirp.update()`
- Configurable position, icons, buttons, and callbacks

---

## Installation

Download `chirp.min.js` and `chirp.min.css` from the [latest release](https://github.com/JoshuaErney/chirp/releases/latest) and reference them in your HTML. There's nothing to install or build.

```html
<link
	rel="stylesheet"
	href="chirp.min.css" />
<script src="chirp.min.js"></script>
```

To read or change the code, use `js/chirp.js` and `css/chirp.css` from this repo instead.

---

## Basic Usage

```js
chirp.toast({
	title: "Success",
	message: "Your changes have been saved.",
	type: "success",
	location: "top-right",
	icon: true,
	dismissable: true,
});
```

---

## API

### `chirp.toast(options)`

| Option            | Type       | Default     | Description                                                                           |
| ----------------- | ---------- | ----------- | ------------------------------------------------------------------------------------- |
| `title`           | `string`   | `null`      | Bold heading, as plain text                                                           |
| `message`         | `string`   | `null`      | Body, as plain text                                                                   |
| `type`            | `string`   | `null`      | `success`, `error`, `warning`, `info`                                                 |
| `location`        | `string`   | `top-right` | `top-right`, `top-center`, `top-left`, `bottom-right`, `bottom-center`, `bottom-left` |
| `icon`            | `boolean`  | `false`     | Show a type-matched icon                                                              |
| `customIcon`      | `string`   | `null`      | Raw HTML/SVG to use as the icon. Needs `icon: true`                                   |
| `theme`           | `string`   | `null`      | `glass`, `brutalist`                                                                  |
| `dismissable`     | `boolean`  | `false`     | Add a close button, and dismiss on click or Escape                                    |
| `duration`        | `number`   | `toastLife` | Milliseconds before auto-dismiss. `Infinity` keeps the toast open                     |
| `progress`        | `boolean`  | `false`     | Show a countdown progress bar                                                         |
| `dedupe`          | `boolean`  | `false`     | Update the open toast with the same type and title instead of adding another          |
| `customHTML`      | `string`   | `null`      | Raw HTML for the toast body                                                           |
| `onClick`         | `function` | `null`      | Fires when the toast is clicked. Mouse and touch only: use a button for key actions   |
| `onRender`        | `function` | `null`      | Fires immediately after the toast is added to the DOM                                 |
| `onTimeout`       | `function` | `null`      | Fires just before the toast auto-dismisses                                            |
| `primaryButton`   | `object`   | `null`      | `{ text: string, onClick?: function, keepOpen?: boolean }`                            |
| `secondaryButton` | `object`   | `null`      | `{ text: string, onClick?: function, keepOpen?: boolean }`                            |

Returns the `toastId` string, which can be passed to `chirp.update()` and `chirp.despawnToast()`.

Clicking a button closes the toast unless you set `keepOpen: true`. To leave toasts open by default, set `chirp.options.closeOnButtonClick = false`. Timers pause while a toast is hovered or has keyboard focus.

> **Security:** `customHTML` and `customIcon` are inserted as raw HTML. Never pass user input to them. `title`, `message` and button text are always safe.

---

### `chirp.update(toastId, changes)`

Changes an open toast and restarts its timer. Accepts any `chirp.toast()` option except `location`, `dedupe` and `onRender`. Anything you leave out stays the same. Returns `false` if the toast has already closed.

```js
const id = chirp.toast({ message: "Uploading...", duration: Infinity });
chirp.update(id, { message: "Uploaded", type: "success", duration: 5000 });
```

---

### `chirp.despawnToast(toastId, onClosed?)`

Programmatically dismiss a toast by its ID. Optionally fires `onClosed` after the exit animation completes.

```js
const id = chirp.toast({ message: "Hello!" });
chirp.despawnToast(id, () => console.log("Toast gone"));
```

---

### `chirp.clearAll()`

Dismisses all active toasts and announces the action to screen readers.

```js
chirp.clearAll();
```

---

### `chirp.promise(options)`

Shows a loading toast that stays open until the promise settles, then shows the outcome.

| Option           | Type                   | Default                  | Description                                    |
| ---------------- | ---------------------- | ------------------------ | ---------------------------------------------- |
| `promise`        | `Promise`              | required                 | The promise to track                           |
| `loadingMessage` | `string`               | `'Loading...'`           | Message shown while pending                    |
| `successMessage` | `string` or `function` | `'Operation successful'` | Message shown on resolve. Receives the result  |
| `errorMessage`   | `string` or `function` | `'An error occurred'`    | Message shown on reject. Receives the error    |
| `location`       | `string`               | `top-right`              | Toast position                                 |
| `theme`          | `string`               | `null`                   | `glass`, `brutalist`                           |
| `duration`       | `number`               | `toastLife`              | How long the outcome stays, in milliseconds    |
| `dismissable`    | `boolean`              | `false`                  | Let the user dismiss the outcome               |
| `progress`       | `boolean`              | `false`                  | Show a countdown once the promise has settled  |

```js
chirp.promise({
	promise: saveDocument(),
	loadingMessage: "Saving...",
	successMessage: (doc) => `Saved ${doc.name}`,
	errorMessage: (error) => `Couldn't save: ${error.message}`,
	location: "bottom-right",
}).catch(() => {});
```

`chirp.promise()` returns a promise that settles the same way as yours, so handle rejections as usual. Note that `fetch()` resolves on HTTP errors like 404, so check `response.ok` and throw if you want the error message.

---

### Global Options

```js
chirp.options.maxToasts = 5; // Max toasts open at once, across all positions (default: 5)
chirp.options.toastLife = 5000; // Auto-dismiss duration in ms (default: 5000)
chirp.options.closeOnButtonClick = true; // Close a toast when one of its buttons is clicked (default: true)
chirp.options.onToast = null; // Fired when any toast is created
chirp.options.onDespawn = null; // Fired when any toast is removed
chirp.options.labels.close = "Close"; // Screen reader text. Also: region, actions, cleared
```

When `maxToasts` is reached, the oldest toast makes room. Toasts with `duration: Infinity`, including pending promises, are only removed if there is nothing else to remove.

---

### Styling

Colours are CSS custom properties, so you can restyle toasts without fighting the built-in rules:

```css
.chirptoast[data-type="success"] {
	--chirp-hue: 170; /* Recolours the whole type */
}

.chirptoast[data-theme="midnight"] {
	/* Use with theme: "midnight" */
	--chirp-bg: #10132b;
	--chirp-fg: #d9dcff;
	--chirp-border: #2c3163;
}
```

See the top of `chirp.css` for the full list. Load your styles after `chirp.css`.

---

## Upgrading to 3.0

See the [changelog](CHANGELOG.md#upgrading) for everything that changed. If you wrote CSS against the old class names, update your selectors:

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

If you only changed colours, the `--chirp-*` properties above are usually simpler than new selectors.

---

## Examples

**Progress bar**

```js
chirp.toast({
	title: "Saved",
	message: "Your file has been uploaded.",
	type: "info",
	icon: true,
	progress: true,
	dismissable: true,
});
```

**Deduplication**

```js
// Repeated calls update the existing toast instead of stacking
chirp.toast({
	title: "Validation error",
	message: "Please fill in all required fields.",
	type: "error",
	icon: true,
	dedupe: true,
});
```

**Global callbacks**

```js
// Set once — fires for every toast in your app
chirp.options.onToast = (toast) => analytics.track("toast_shown", { id: toast.id });
chirp.options.onDespawn = (toast) => analytics.track("toast_dismissed", { id: toast.id });
```

**With buttons**

```js
chirp.toast({
	title: "Delete item?",
	message: "This action cannot be undone.",
	type: "error",
	icon: true,
	duration: Infinity, // Wait for an answer
	primaryButton: {
		text: "Delete",
		onClick: () => deleteItem(),
	},
	secondaryButton: {
		text: "Cancel",
		onClick: () => console.log("Cancelled"),
	},
});
```

**Custom icon and theme**

```js
chirp.toast({
	message: "Copied to clipboard.",
	theme: "glass",
	icon: true,
	customIcon: "<svg>...</svg>",
	dismissable: true,
});
```

---

## Accessibility

Chirp is built with accessibility as a core requirement, not an afterthought.

- Each screen position is a labelled `role="region"`, so screen reader users can jump to it
- New and updated toasts are announced with `document.ariaNotify()`, or a hidden live region in browsers without it. Errors are announced with high priority
- Dismissable toasts have a real close button, and `Escape` closes the toast that has focus
- When a focused toast closes, focus moves to the next toast, or back to where it was
- Timers pause on hover and keyboard focus
- Text and button colours meet 4.5:1 contrast in light and dark mode. The `glass` theme is translucent, so its contrast also depends on the page behind it
- Animations are removed or slowed under `prefers-reduced-motion`
- System colours are respected under `forced-colors`

Toasts are easy to miss, so don't make one the only place to find important information or take an action.

---

## Browser Support

Chirp targets modern browsers and uses the following features:

- `:focus-visible`, `:is()`, CSS custom properties, `forced-colors` — all modern browsers
- `color-mix()` (`glass` theme and close button hover) — Chrome 111+, Firefox 113+, Safari 16.2+
- `popover` — keeps toasts above everything else. Older browsers fall back to `z-index`
- `document.ariaNotify()` — older browsers fall back to live regions
- `backdrop-filter` (`glass` theme) — no blur in Firefox before 103

---

## Attribution

Chirp is forked from [Butterup](https://github.com/dgtlss/butterup) by [Nathan Langer](https://github.com/dgtlss), distributed under the MIT License.

---

## License

MIT — free to use in personal and commercial projects. See [LICENSE](LICENSE).

---

## Contributing

Fork the repo, make your changes, and open a pull request. Bug fixes and improvements are welcome.

Chirp is plain HTML, CSS and JavaScript. Open `index.html` in a browser to try your changes.

| File                                       | What it is           |
| ------------------------------------------ | -------------------- |
| `js/chirp.js`, `css/chirp.css`             | The library          |
| `index.html`, `js/demo.js`, `css/style.css` | The demo page       |
