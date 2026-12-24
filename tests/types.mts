// Compile-only checks for the type definitions. Run with `npm run typecheck`.
import chirp, { type ToastOptions } from 'chirp';

const options: ToastOptions = { title: 'Hi', type: 'success', duration: Infinity, theme: 'my-theme' };
const id: string = chirp.toast(options);
const updated: boolean = chirp.update(id, { message: 'Changed', primaryButton: { text: 'Undo', keepOpen: true } });
const result: Promise<number> = chirp.promise({
    promise: Promise.resolve(42),
    successMessage: value => `Got ${value.toFixed(1)}`,
});

// @ts-expect-error Unknown type
chirp.toast({ type: 'danger' });
// @ts-expect-error A toast can't move once it's open
chirp.update(id, { location: 'top-left' });

export { updated, result };
