/** Turns an Axios error into a sentence worth showing: the server's own message when it sent one. */
export function apiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
    const { status, data } = err?.response || {};
    if (status) {
        if (status === 401) return 'Your session has expired. Please sign in again.';
        if (data?.errors) return Object.values(data.errors).join('. ');
        return data?.message || fallback;
    }
    if (err?.code === 'ERR_NETWORK' || err?.code === 'ECONNABORTED') {
        return 'Could not reach the server. Please check your connection and try again.';
    }
    return fallback;
}
