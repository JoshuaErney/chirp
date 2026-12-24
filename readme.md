<div align="center">

# 🐦 Chirp

**Simple, accessible toast notifications in plain JavaScript and CSS.**

No dependencies. No build step. Two files.

[Download](https://github.com/JoshuaErney/chirp/releases/latest) · [Get started](#get-started) · [Options](#options) · [Changelog](CHANGELOG.md)

</div>

## Features

- **Four types and two themes:** success, error, warning and info, plus glass and brutalist
- **Promise toasts:** show loading, then success or failure
- **Live updates:** change a toast while it's open
- **Accessible:** screen reader announcements, keyboard support, and timers that pause on hover and focus
- **Adapts to the user:** dark mode, reduced motion, high contrast and small screens

## Get started

Download `chirp.min.css` and `chirp.min.js` from the [latest release](https://github.com/JoshuaErney/chirp/releases/latest) and add them to your page:

```html
<link rel="stylesheet" href="chirp.min.css">
<script src="chirp.min.js"></script>
```

Then show a toast:

```js
chirp.toast({
    title: 'Saved',
    message: 'Your changes have been saved.',
    type: 'success',
    icon: true,
    dismissable: true,
});
```

To see everything in action, download this repo and open `index.html`.

## Examples

**Ask a question**

```js
chirp.toast({
    title: 'Delete item?',
    message: 'This action cannot be undone.',
    type: 'error',
    duration: Infinity,
    primaryButton: { text: 'Delete', onClick: () => deleteItem() },
    secondaryButton: { text: 'Cancel' },
});
```

**Follow a promise**

```js
chirp.promise({
    promise: saveDocument(),
    loadingMessage: 'Saving...',
    successMessage: (doc) => `Saved ${doc.name}`,
    errorMessage: (error) => `Couldn't save: ${error.message}`,
}).catch(() => {});
```

The returned promise settles the same way as yours, so handle errors as usual.

**Update an open toast**

```js
const id = chirp.toast({ message: 'Uploading...', duration: Infinity });

chirp.update(id, { message: 'Uploaded', type: 'success', duration: 5000 });
```

## Options

Pass these to `chirp.toast()`. All of them are optional.

| Option | Default | Description |
| --- | --- | --- |
| `title` | | Bold heading |
| `message` | | Body text |
| `type` | | `success`, `error`, `warning` or `info` |
| `theme` | | `glass`, `brutalist` or [your own](#styling) |
| `location` | `top-right` | `top` or `bottom`, then `-left`, `-center` or `-right` |
| `duration` | `5000` | Time on screen in milliseconds, or `Infinity` to stay open |
| `icon` | `false` | Show the icon for the toast's type |
| `dismissable` | `false` | Add a close button, and close on click or <kbd>Esc</kbd> |
| `progress` | `false` | Show a countdown bar |
| `dedupe` | `false` | Update a matching open toast instead of adding another |
| `primaryButton`, `secondaryButton` | | `{ text, onClick, keepOpen }`. Clicking closes the toast unless `keepOpen` is `true` |
| `customIcon` | | Your own icon as HTML or SVG. Needs `icon: true` |
| `customHTML` | | HTML for the body |
| `onClick`, `onRender`, `onTimeout` | | Run when the toast is clicked, first shown, or times out |

> [!WARNING]
> `customHTML` and `customIcon` are added to the page as raw HTML, so never pass user input to them. Titles, messages and button text are always treated as plain text.

## Methods

| Method | Description |
| --- | --- |
| `chirp.toast(options)` | Shows a toast and returns its ID |
| `chirp.update(id, options)` | Changes an open toast and restarts its timer. Returns `false` if it has closed |
| `chirp.promise(options)` | Shows a toast that follows a promise |
| `chirp.despawnToast(id, onClosed)` | Closes a toast, then runs the optional callback |
| `chirp.clearAll()` | Closes every toast |

`chirp.promise()` takes `promise`, `loadingMessage`, `successMessage` and `errorMessage`, plus `location`, `theme`, `duration`, `dismissable` and `progress` from the options above.

## Settings

Change the defaults for every toast. These are the starting values:

```js
chirp.options.maxToasts = 5;             // Most toasts open at once
chirp.options.toastLife = 5000;          // Default duration in milliseconds
chirp.options.closeOnButtonClick = true; // Close a toast when its button is clicked
chirp.options.onToast = null;            // Runs when any toast opens
chirp.options.onDespawn = null;          // Runs when any toast closes
```

To translate the screen reader text, set `region`, `close`, `actions` and `cleared` on `chirp.options.labels`.

## Styling

Colours are CSS custom properties. Add your own styles after Chirp's stylesheet:

```css
/* Change the colour of a type */
.chirptoast[data-type="success"] {
    --chirp-hue: 170;
}

/* Make a theme, then use it with theme: 'midnight' */
.chirptoast[data-theme="midnight"] {
    --chirp-bg: #10132b;
    --chirp-fg: #d9dcff;
    --chirp-border: #2c3163;
}
```

The full list is near the top of [`css/chirp.css`](css/chirp.css).

## Accessibility

Chirp announces each toast to screen readers and never steals focus. Text meets 4.5:1 contrast in light and dark mode, except in the see-through `glass` theme, where it depends on your page.

Toasts are easy to miss, so don't make one the only place to find important information.

## Browser support

Made for current versions of Chrome, Edge, Firefox and Safari.

## Contributing

Bug reports and pull requests are welcome. The library is `js/chirp.js` and `css/chirp.css`. Open `index.html` to try your changes.

## License

[MIT](LICENSE). Chirp is a fork of [Butterup](https://github.com/dgtlss/butterup) by Nathan Langer.
