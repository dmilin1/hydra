import { Parser } from "htmlparser2";
import { Platform } from "react-native";
import safeFetch from "./safeFetch";

export type OpenGraphData = {
  title?: string;
  type?: string;
  image?: string;
  url?: string;
  description?: string;
  favicon?: string;
};

// Some SVGs crash expo-image before iOS 18: https://github.com/expo/expo/issues/24885
const SVG_MAY_CRASH =
  Platform.OS === "ios" && parseInt(String(Platform.Version), 10) < 18;

function isSVG(url?: string): boolean {
  return /\.svgz?($|[?#])/i.test(url ?? "");
}

// RN's global URL can't resolve relative paths
function resolveURL(href: string, base: string): string | undefined {
  if (/^https?:\/\//i.test(href)) return href;
  if (href.startsWith("//")) return `https:${href}`;
  const origin = base.match(/^https?:\/\/[^/?#]+/i)?.[0];
  if (!origin || /^[a-z][a-z\d+.-]*:/i.test(href)) return undefined;
  if (href.startsWith("/")) return origin + href;
  const path = base.slice(origin.length).split(/[?#]/)[0] ?? "";
  return origin + (path.slice(0, path.lastIndexOf("/") + 1) || "/") + href;
}

export default class URL {
  url: string;

  constructor(url: string) {
    if (!url.startsWith("https://")) {
      this.url = `https://${url}`;
    } else {
      this.url = url;
    }
  }

  toString(): string {
    return this.url;
  }

  getPrettyHostName(): string {
    return this.getHostName().replace("www.", "");
  }

  getHostName(): string {
    return this.url.split("https://")[1]?.split("/")[0] ?? "";
  }

  getBasePath(): string {
    return this.url.split(/\?|#/)[0] ?? "";
  }

  // Reddit's playlists are requested as HLSPlaylist%2Em3u8 (see formatVideos).
  isHLS(): boolean {
    return /(\.|%2E)m3u8$/i.test(this.getBasePath());
  }

  getURLParams(): string {
    return this.url.split("?")[1] ?? "";
  }

  getRelativePath(): string {
    return this.url.split(/\.it|\.com|hydra:\/\/|\?/)[1] ?? "";
  }

  getQueryParam(key: string): string | null {
    const urlParams = this.getURLParams();
    const urlParamsObject = new URLSearchParams(urlParams);
    return urlParamsObject.get(key);
  }

  changeQueryParam(key: string, value: string): URL {
    const urlParams = this.getURLParams();
    const urlParamsObject = new URLSearchParams(urlParams);
    urlParamsObject.set(key, value);
    this.url = this.url.split("?")[0] + "?" + urlParamsObject.toString();
    return this;
  }

  setQueryParams(params: { [key: string]: string }): URL {
    const urlParams = this.getURLParams();
    const urlParamsObject = new URLSearchParams(urlParams);
    Object.keys(params).forEach((key) => {
      if (params[key] != null) {
        urlParamsObject.set(key, params[key]);
      }
    });
    this.url = this.url.split("?")[0] + "?" + urlParamsObject.toString();
    return this;
  }

  deleteQueryParam(key: string): URL {
    const urlParams = this.getURLParams();
    const urlParamsObject = new URLSearchParams(urlParams);
    urlParamsObject.delete(key);
    this.url = this.url.split("?")[0] + "?" + urlParamsObject.toString();
    return this;
  }

  async getOpenGraphData(): Promise<OpenGraphData | undefined> {
    try {
      const res = await safeFetch(this.url, {
        timeout: 1_750, // Don't slow down loads if some site is slow to respond
        rejectDataResponse: true,
      });
      const html = await res.text();
      const results: OpenGraphData = {};
      let pageTitle: string | undefined;
      let inTitle = false;
      let bestIconScore = -1;
      const parser = new Parser({
        onopentag(name, attribs) {
          if (name === "meta" && attribs.property?.startsWith("og:")) {
            const key = attribs.property.split("og:")[1] as keyof OpenGraphData;
            if (key === "image" && SVG_MAY_CRASH && isSVG(attribs.content)) {
              return;
            }
            results[key] = attribs.content;
          } else if (name === "link" && attribs.href) {
            const rels = attribs.rel?.toLowerCase().split(/\s+/) ?? [];
            const isTouchIcon = rels.some((rel) =>
              rel.startsWith("apple-touch-icon"),
            );
            if (!isTouchIcon && !rels.includes("icon")) return;
            const svg = attribs.type === "image/svg+xml" || isSVG(attribs.href);
            if (svg && SVG_MAY_CRASH) return;
            const size = svg
              ? 1_000
              : Math.max(
                  0,
                  ...(attribs.sizes?.match(/\d+/g) ?? []).map(Number),
                );
            // Touch icons are opaque, so they stay visible on dark themes
            const score = isTouchIcon ? size + 10_000 : size;
            const href = resolveURL(attribs.href, res.url);
            if (href && score > bestIconScore) {
              bestIconScore = score;
              results.favicon = href;
            }
          } else if (name === "title" && pageTitle === undefined) {
            // Inline SVGs in the body have <title>s too
            pageTitle = "";
            inTitle = true;
          }
        },
        ontext(text) {
          if (inTitle) pageTitle += text;
        },
        onclosetag(name) {
          if (name === "title") inTitle = false;
        },
      });
      parser.write(html);
      parser.end();
      results.title ||= pageTitle?.replace(/\s+/g, " ").trim() || undefined;
      return results;
    } catch (_) {
      // if we can't get the open graph data, just return undefined
    }
  }
}
