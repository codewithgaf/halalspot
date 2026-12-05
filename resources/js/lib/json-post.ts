export function jsonPost(
    url: string,
    data: Record<string, unknown>,
    signal?: AbortSignal,
) {
    if (!url.startsWith('/') || url.startsWith('//'))
        throw new Error('A same-origin endpoint is required.');
    const cookie = document.cookie
        .split('; ')
        .find((item) => item.startsWith('XSRF-TOKEN='));
    const token = cookie
        ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length))
        : '';
    return fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        signal,
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': token,
        },
        body: JSON.stringify(data),
    });
}
