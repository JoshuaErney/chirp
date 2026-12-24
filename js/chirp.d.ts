export = chirp;
export as namespace chirp;

declare const chirp: chirp.Chirp;

declare namespace chirp {
    type ToastType = 'success' | 'error' | 'warning' | 'info';
    type ToastLocation = 'top-right' | 'top-center' | 'top-left' | 'bottom-right' | 'bottom-center' | 'bottom-left';
    /** A built-in theme, or your own name to style with `.chirptoast[data-theme="name"]`. */
    type ToastTheme = 'glass' | 'brutalist' | (string & {});

    interface ToastButton {
        text: string;
        onClick?: (event: MouseEvent) => void;
        /** Leave the toast open after a click. Overrides `chirp.options.closeOnButtonClick`. */
        keepOpen?: boolean;
    }

    interface ToastContent {
        /** Plain text. */
        title?: string | null;
        /** Plain text. */
        message?: string | null;
        /** Raw HTML. Never pass untrusted input. */
        customHTML?: string | null;
        type?: ToastType | null;
        theme?: ToastTheme | null;
        icon?: boolean;
        /** Raw HTML or SVG. Never pass untrusted input. */
        customIcon?: string | null;
        dismissable?: boolean;
        /** Milliseconds, or Infinity to stay open. Default: `chirp.options.toastLife`. */
        duration?: number;
        progress?: boolean;
        onClick?: ((event: MouseEvent) => void) | null;
        onTimeout?: ((toast: HTMLLIElement) => void) | null;
        primaryButton?: ToastButton | null;
        secondaryButton?: ToastButton | null;
    }

    interface ToastOptions extends ToastContent {
        location?: ToastLocation;
        /** Update a matching open toast instead of adding another. */
        dedupe?: boolean;
        onRender?: ((toast: HTMLLIElement) => void) | null;
    }

    interface PromiseOptions<T> {
        promise: PromiseLike<T> | T;
        loadingMessage?: string;
        successMessage?: string | ((result: T) => string);
        errorMessage?: string | ((error: any) => string);
        location?: ToastLocation;
        theme?: ToastTheme;
        /** How long the result stays, in milliseconds. */
        duration?: number;
        /** Whether the result can be dismissed. */
        dismissable?: boolean;
        /** Show a countdown once the promise settles. */
        progress?: boolean;
    }

    interface GlobalOptions {
        maxToasts: number;
        toastLife: number;
        /** Whether clicking a toast button closes the toast. Default: true. */
        closeOnButtonClick: boolean;
        onToast: ((toast: HTMLLIElement) => void) | null;
        onDespawn: ((toast: HTMLLIElement) => void) | null;
        labels: {
            region: string;
            close: string;
            actions: string;
            cleared: string;
        };
    }

    interface Chirp {
        options: GlobalOptions;
        /** Number of open toasts. */
        readonly currentToasts: number;
        /** Shows a toast and returns its ID. */
        toast(options?: ToastOptions): string;
        /** Changes an open toast and restarts its timer. Returns false if it has closed. */
        update(toastId: string, changes: ToastContent): boolean;
        despawnToast(toastId: string, onClosed?: (toast: HTMLLIElement) => void): void;
        clearAll(): void;
        /** Tracks a promise in a toast. Settles the same way the original promise does. */
        promise<T>(options: PromiseOptions<T>): Promise<T>;
    }
}
