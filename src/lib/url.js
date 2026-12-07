export const hostOf = (url) => new URL(url).host.replace(/^www\./, '');
