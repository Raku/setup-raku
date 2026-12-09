import * as http from "@actions/http-client";

export function newClient(
  options: { readonly followRedirects?: boolean } = {},
): http.HttpClient {
  return new http.HttpClient("setup-raku", [], {
    allowRetries: true,
    maxRetries: 3,
    allowRedirects: options.followRedirects ?? true,
  });
}

/** GET a text resource. Returns `null` when it does not exist (HTTP 404). */
export async function fetchText(url: string): Promise<string | null> {
  const res = await newClient().get(url);
  const body = await res.readBody();
  const status = res.message.statusCode;
  if (status === 404) {
    return null;
  }
  if (status === undefined || status < 200 || status >= 300) {
    throw new Error(`GET ${url} failed with HTTP status ${status ?? "?"}`);
  }
  return body;
}
