import * as Sentry from "@sentry/react-native";

import { USER_AGENT } from "../UserAgent";
import safeFetch from "../../utils/safeFetch";
import { getTranslationLanguage } from "./Translation";
import {
  getWebToken,
  RecentTokenRejectedError,
  refreshWebToken,
} from "./WebToken";

const GQL_URL = "https://cf.gql-fed.reddit.com/";

/**
 * A persisted query from Reddit's own app. Reddit's GraphQL API only runs
 * queries it already knows, identified by the sha256 hash of the query
 * document, so requests send the name and hash instead of the query itself.
 */
export type GqlOperation = {
  name: string;
  hash: string;
  /** Retried on network failures and 5xx responses. */
  retry?: boolean;
};

/** A write. Never retried, since a lost response may still have posted it. */
export function defineOperation(name: string, hash: string): GqlOperation {
  return { name, hash };
}

/** A read, safe to send again. */
export function defineQuery(name: string, hash: string): GqlOperation {
  return { name, hash, retry: true };
}

// Not on 429s or other 4xx: a retry would only add to a rate limit.
const RETRY_DELAYS_MS = [1000, 3000];

type GqlErrorItem = {
  message: string;
  path?: (string | number)[];
  extensions?: { code?: string; [key: string]: any };
};

export class GqlError extends Error {
  operation: string;
  status: number;
  errors: GqlErrorItem[];

  constructor(operation: string, status: number, errors: GqlErrorItem[]) {
    const detail = errors[0]?.extensions?.code ?? errors[0]?.message;
    super(`${operation} failed (HTTP ${status}${detail ? `, ${detail}` : ""})`);
    this.name = "GqlError";
    this.operation = operation;
    this.status = status;
    this.errors = errors;
  }
}

type GqlResponse = {
  data?: any;
  errors?: GqlErrorItem[];
};

type GqlOptions = {
  /**
   * Have Reddit translate the response into the user's translation language,
   * if one is set. Only for queries that return posts or comments themselves:
   * with it, feed queries like SubredditFeedSdui can come back empty.
   */
  translate?: boolean;
};

async function send(
  operation: GqlOperation,
  variables: Record<string, any>,
  token: string,
  options: GqlOptions,
) {
  const language = options.translate ? getTranslationLanguage() : undefined;
  return await safeFetch(GQL_URL, {
    method: "POST",
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...(language
        ? { "X-Reddit-Translations": `enabled, seo, ${language}` }
        : {}),
    },
    body: JSON.stringify({
      operationName: operation.name,
      variables,
      extensions: {
        persistedQuery: { version: 1, sha256Hash: operation.hash },
      },
    }),
  });
}

async function sendWithRetry(...args: Parameters<typeof send>) {
  const [operation] = args;
  for (let attempt = 0; ; attempt++) {
    const canRetry = operation.retry && attempt < RETRY_DELAYS_MS.length;
    try {
      const res = await send(...args);
      if (res.status < 500 || !canRetry) return res;
    } catch (e) {
      // safeFetch rejects with a TypeError when the connection fails or times out.
      if (!(e instanceof TypeError) || !canRetry) throw e;
    }
    await new Promise((resolve) =>
      setTimeout(resolve, RETRY_DELAYS_MS[attempt]),
    );
  }
}

/**
 * Runs a GraphQL operation as the logged in user and returns its `data`.
 *
 * Throws NotLoggedInError when no user is logged in, and GqlError when Reddit
 * returns no data. Responses with both data and errors (e.g. one field of a
 * post failed to resolve) return the partial data.
 */
export async function gql(
  operation: GqlOperation,
  variables: Record<string, any> = {},
  options: GqlOptions = {},
): Promise<any> {
  const token = await getWebToken();
  let res = await sendWithRetry(operation, variables, token, options);
  if (res.status === 401 || res.status === 403) {
    // Reddit's edge rejects invalid or revoked tokens with a 403 HTML page
    // (401 means no token at all). Retry once with a new token, unless this
    // one was only just issued: then the rejection is about something else,
    // and the error below is thrown instead.
    const newToken = await refreshWebToken(token).catch((e) => {
      if (e instanceof RecentTokenRejectedError) return null;
      throw e;
    });
    if (newToken) {
      res = await sendWithRetry(operation, variables, newToken, options);
    }
  }

  let json: GqlResponse;
  try {
    // Not res.json(): its parse-failure breadcrumb includes the request
    // headers, and so the token.
    json = JSON.parse(await res.text());
  } catch (_e) {
    throw new GqlError(operation.name, res.status, [
      { message: "Response was not JSON" },
    ]);
  }

  if (!res.ok || json.data == null) {
    throw new GqlError(operation.name, res.status, json.errors ?? []);
  }
  if (json.errors?.length) {
    Sentry.addBreadcrumb({
      message: `${operation.name} returned partial data`,
      data: { errors: json.errors },
    });
  }
  return json.data;
}

/**
 * Throws Reddit's reason (e.g. rate limited, locked or archived) when a
 * mutation's result isn't ok.
 */
export function assertOk(result: any, fallback: string) {
  if (result?.ok) return;
  throw new Error(
    result?.fieldErrors?.[0]?.message ??
      result?.errors?.[0]?.message ??
      fallback,
  );
}
