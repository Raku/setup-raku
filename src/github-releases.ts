import { newClient } from "./http.js";

export interface GithubRepo {
  readonly owner: string;
  readonly name: string;
}

function repoUrl(repo: GithubRepo): string {
  return `https://github.com/${repo.owner}/${repo.name}`;
}

/** Download URL of an asset attached to the release with the given tag. */
export function assetUrl(repo: GithubRepo, tag: string, asset: string): string {
  return `${repoUrl(repo)}/releases/download/${tag}/${asset}`;
}

/**
 * Tag of the latest (non-prerelease) release.
 *
 * Reads it from the redirect of `/releases/latest` rather than the REST API,
 * so it needs no token and is not subject to API rate limits.
 */
export async function latestTag(repo: GithubRepo): Promise<string> {
  const url = `${repoUrl(repo)}/releases/latest`;
  const res = await newClient({ followRedirects: false }).get(url);
  await res.readBody();
  const location = res.message.headers.location;
  const tag =
    location === undefined
      ? undefined
      : /\/releases\/tag\/([^/?#]+)/.exec(location)?.[1];
  if (tag === undefined) {
    throw new Error(
      `Could not determine the latest release of ${repo.owner}/${repo.name} ` +
        `(HTTP status ${res.message.statusCode ?? "?"} from ${url})`,
    );
  }
  return decodeURIComponent(tag);
}
