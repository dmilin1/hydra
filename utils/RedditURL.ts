import KeyStore from "./KeyStore";
import URL from "./URL";
import {
  DEFAULT_COMMENT_SORT_KEY,
  DEFAULT_MULTIREDDIT_SORT_KEY,
  DEFAULT_MULTIREDDIT_SORT_TOP_KEY,
  DEFAULT_POST_SORT_KEY,
  DEFAULT_POST_SORT_TOP_KEY,
  LAST_HOME_FEED_KEY,
  makeCommentSubredditSortKey,
  makePostMultiredditSortKey,
  makePostMultiredditSortTopKey,
  makePostSubredditSortKey,
  makePostSubredditSortTopKey,
  REMEMBER_COMMENT_SUBREDDIT_SORT_KEY,
  REMEMBER_MULTIREDDIT_SORT_KEY,
  REMEMBER_POST_SUBREDDIT_SORT_KEY,
  SORT_HOME_PAGE,
} from "../constants/SettingsKeys";
import { USER_AGENT } from "../api/UserAgent";

// Reddit serves some accounts Cloudflare hosts (cf.preview.redd.it) for the same images,
// and newer image posts link to media.redd.it/v1/.
const IMAGE_HOST = /^https:\/\/(cf\.)?(i|preview|media)\.redd\.it\//;

// CLASSIC is old Reddit's front page.
export type HomeFeed = "FOLLOWING" | "FOR_YOU" | "CLASSIC";

export enum PageType {
  HOME,
  POST_DETAILS,
  SUBREDDIT,
  SUBREDDIT_SEARCH,
  MULTIREDDIT,
  USER,
  SEARCH,
  INBOX,
  SIDEBAR,
  WIKI,
  CHAT,

  ACCOUNTS,
  SETTINGS,
  WEBVIEW,

  IMAGE,

  UNKNOWN,
}

export default class RedditURL extends URL {
  url: string;

  constructor(url: string) {
    super(url);
    if (
      /* Override super() call if short reddit link */
      url.startsWith("/r") ||
      url.startsWith("/u") ||
      url.startsWith("/user") ||
      url.startsWith("/search")
    ) {
      this.url = `https://www.reddit.com${url}`;
    } else if (url.startsWith("hydra://")) {
      this.url = url;
    } else if (url.startsWith("https://old.reddit.com")) {
      this.url = url.replace(
        "https://old.reddit.com",
        "https://www.reddit.com",
      );
    } else if (url.startsWith("http://old.reddit.com")) {
      this.url = url.replace("http://old.reddit.com", "https://www.reddit.com");
    } else if (url.startsWith("https://reddit.com")) {
      this.url = url.replace("https://reddit.com", "https://www.reddit.com");
    } else if (url.startsWith("https://")) {
      this.url = url;
    } else if (url.startsWith("www")) {
      this.url = `https://${url}`;
    } else if (url.startsWith("reddit.com")) {
      this.url = `https://www.${url}`;
    } else {
      throw new Error(`Weird URL being passed ${url}`);
    }
    if (this.url.startsWith("https://www.reddit.com/r/u_")) {
      this.url = this.url.replace(
        "https://www.reddit.com/r/u_",
        "https://www.reddit.com/user/",
      );
    }
    if (
      !this.url.startsWith("hydra://") &&
      !this.url.startsWith("https://www.reddit.com") &&
      !this.url.startsWith("https://v.redd.it") &&
      !this.url.startsWith("https://redd.it") &&
      !IMAGE_HOST.test(this.url)
    ) {
      throw new Error("Not a reddit URL");
    }
  }

  static getURLIfValid(url: string) {
    try {
      return { url: new RedditURL(url).toString(), isValid: true };
    } catch (_e) {
      return { url, isValid: false };
    }
  }

  static getPageType(url: string): PageType {
    try {
      const redditURL = new RedditURL(url);
      return redditURL.getPageType();
    } catch (_e) {
      return PageType.UNKNOWN;
    }
  }

  getSort(): [string | null, string | null] {
    const pageType = this.getPageType();
    if ([PageType.HOME, PageType.SUBREDDIT].includes(pageType)) {
      const sort = this.url.split(/\/r\/|\/|\?/).slice(3, 5) ?? [];
      for (const check of ["best", "hot", "new", "top", "rising"]) {
        if (sort.includes(check)) {
          return [check, this.getQueryParam("t")];
        }
      }
    } else if (pageType === PageType.MULTIREDDIT) {
      const sort = this.url.split(/\/m\/|\/|\?/).slice(6, 7)[0];
      for (const check of ["hot", "new", "top", "rising", "controversial"]) {
        if (sort === check) {
          return [
            check,
            check === "top" ? (this.getQueryParam("t") ?? "day") : null,
          ];
        }
      }
    } else if (pageType === PageType.SUBREDDIT_SEARCH) {
      return [this.getQueryParam("sort"), null];
    } else if ([PageType.POST_DETAILS, PageType.SEARCH].includes(pageType)) {
      return [this.getQueryParam("sort"), this.getQueryParam("t")];
    } else if (pageType === PageType.USER) {
      return [this.getQueryParam("sort") ?? "new", this.getQueryParam("t")];
    }
    return [null, null];
  }

  changeSort(sort: string, time?: string): RedditURL {
    const subreddit = this.getSubreddit();
    const urlParams = this.getURLParams();
    const pageType = this.getPageType();
    if (sort === "Q&A") {
      sort = "qa";
    }
    if (sort === "Comment Count") {
      sort = "comments";
    }
    if (pageType === PageType.HOME) {
      this.url = `https://www.reddit.com/${sort.toLowerCase()}/?${urlParams}`;
    } else if (pageType === PageType.SUBREDDIT) {
      this.url = `https://www.reddit.com/r/${subreddit}/${sort.toLowerCase()}/?${urlParams}`;
    } else if (
      pageType === PageType.SUBREDDIT_SEARCH ||
      pageType === PageType.SEARCH
    ) {
      this.changeQueryParam("sort", sort.toLowerCase());
    } else if (pageType === PageType.POST_DETAILS) {
      this.changeQueryParam("sort", sort.toLowerCase());
    } else if (pageType === PageType.MULTIREDDIT) {
      const pathParts = this.getRelativePath().split("/");
      pathParts[5] = sort.toLowerCase();
      this.url = `https://www.reddit.com${pathParts.join("/")}?${urlParams}`;
    } else if (pageType === PageType.USER) {
      this.changeQueryParam("sort", sort.toLowerCase());
    }
    if (time) {
      this.changeQueryParam("t", time.toLowerCase());
    }
    return this;
  }

  getHomeFeed(): HomeFeed {
    const feed = this.getQueryParam("feed")?.toUpperCase();
    return feed === "FOR_YOU" || feed === "CLASSIC" ? feed : "FOLLOWING";
  }

  getBasePage(): string {
    const pageType = this.getPageType();
    if (pageType === PageType.HOME) {
      return this.getBasePath().replace(/(reddit\.com).*/, "$1");
    }
    if (pageType === PageType.SUBREDDIT) {
      return this.getBasePath().replace(/(\/r\/.+)\/.*/, "$1");
    }
    return this.getBasePath();
  }

  getSubreddit(): string {
    return this.url.split("/r/")[1]?.split(/\/|\?/)[0] ?? "";
  }

  getMultiredditPath(): string {
    const match = this.getRelativePath().match(
      /\/(?:user|u)\/([^/]+)\/m\/([^/]+)/,
    );
    return match ? `${match[1]}/${match[2]}` : "";
  }

  getSearchWithinURL(text: string): string {
    const [user, multi] = this.getMultiredditPath().split("/");
    const feedPath = multi
      ? `user/${user}/m/${multi}`
      : `r/${this.getSubreddit()}`;
    return new RedditURL(`https://www.reddit.com/${feedPath}/search/`)
      .setQueryParams({ q: text, restrict_sr: "true" })
      .toString();
  }

  getPageType(): PageType {
    const relativePath = this.getRelativePath();
    if (this.url.startsWith("hydra://accounts")) {
      return PageType.ACCOUNTS;
    } else if (this.url.startsWith("hydra://settings")) {
      return PageType.SETTINGS;
    } else if (this.url.startsWith("hydra://webview")) {
      return PageType.WEBVIEW;
    } else if (
      relativePath === "" ||
      relativePath === "/" ||
      relativePath.startsWith("/best") ||
      relativePath.startsWith("/hot") ||
      relativePath.startsWith("/new") ||
      relativePath.startsWith("/top") ||
      relativePath.startsWith("/rising")
    ) {
      return PageType.HOME;
    } else if (relativePath.includes("/comments/")) {
      return PageType.POST_DETAILS;
    } else if (
      relativePath.startsWith("/r/") &&
      relativePath.includes("/search/")
    ) {
      return PageType.SUBREDDIT_SEARCH;
    } else if (
      relativePath.startsWith("/r/") &&
      (relativePath.includes("/wiki/") || relativePath.includes("/w/"))
    ) {
      return PageType.WIKI;
    } else if (
      relativePath.startsWith("/r/") &&
      relativePath.includes("/about/")
    ) {
      return PageType.SIDEBAR;
    } else if (relativePath.startsWith("/r/")) {
      return PageType.SUBREDDIT;
    } else if (relativePath.startsWith("/message/inbox")) {
      return PageType.INBOX;
    } else if (relativePath.startsWith("/chat")) {
      return PageType.CHAT;
    } else if (
      relativePath.match(/^\/(user|u)\/[^/]+\/m\/[^/]+\/search(\/|$)/)
    ) {
      return PageType.SUBREDDIT_SEARCH;
    } else if (relativePath.match(/\/(user|u)\/.*\/m\/.*/)) {
      return PageType.MULTIREDDIT;
    } else if (
      relativePath.startsWith("/u/") ||
      relativePath.startsWith("/user/")
    ) {
      return PageType.USER;
    } else if (relativePath.startsWith("/search")) {
      return PageType.SEARCH;
    } else if (IMAGE_HOST.test(this.url)) {
      return PageType.IMAGE;
    } else {
      return PageType.UNKNOWN;
    }
  }

  getPageName(): string {
    let name = "";
    const pageType = this.getPageType();
    if (pageType === PageType.HOME) {
      const relativePath = this.getRelativePath();
      name = relativePath.split("/")[1];
      name = name ? name : "Home";
      name = name.charAt(0).toUpperCase() + name.slice(1);
    } else if (pageType === PageType.POST_DETAILS) {
      name = this.getSubreddit();
    } else if (pageType === PageType.SIDEBAR) {
      name = "Sidebar";
    } else if (pageType === PageType.WIKI) {
      name = "Wiki";
    } else if (pageType === PageType.CHAT) {
      name = "Chat";
    } else if (pageType === PageType.SUBREDDIT) {
      name = this.getSubreddit();
    } else if (pageType === PageType.MULTIREDDIT) {
      name = this.getRelativePath().split("/")[4] ?? "Multireddit";
    } else if (pageType === PageType.USER) {
      name = this.getRelativePath().split("/")[2] ?? "User";
    } else if (pageType === PageType.SEARCH) {
      name = "Search";
    } else if (pageType === PageType.ACCOUNTS) {
      name = "Accounts";
    } else if (pageType === PageType.SETTINGS) {
      const route = this.getRelativePath().split("/").slice(-1)[0];
      name = route.replace(/([A-Z])/g, " $1").trim();
      name = name.charAt(0).toUpperCase() + name.slice(1);
    } else if (pageType === PageType.UNKNOWN) {
      name = "Error";
    }
    return name;
  }

  /**
   * Properly formats shortened URLs and forwarded URLs
   */
  async resolveURL(): Promise<RedditURL> {
    if (this.getRelativePath().startsWith("/u/")) {
      this.url = this.url.replace("/u/", "/user/");
      return this;
    }
    if (
      this.getPageType() !== PageType.UNKNOWN &&
      !this.url.match(/\/r\/.*\/s\//) // Reddit shortened post URLs /r/subreddit/s/post
    ) {
      return this;
    }
    const response = await fetch(this.url, {
      method: "HEAD",
      redirect: "follow",
      headers: {
        "User-Agent": USER_AGENT,
      },
    });
    this.url = response.url;
    return this;
  }

  applyPreferredSorts(): RedditURL {
    const pageType = this.getPageType();
    const [sort, _sortTime] = this.getSort();

    if (pageType === PageType.HOME && !this.getQueryParam("feed")) {
      const lastHomeFeed = KeyStore.getString(LAST_HOME_FEED_KEY);
      if (lastHomeFeed) this.changeQueryParam("feed", lastHomeFeed);
    }

    if (sort) return this;

    const shouldApplySortToHomePage = KeyStore.getBoolean(SORT_HOME_PAGE);

    if (pageType === PageType.HOME && !shouldApplySortToHomePage) return this;

    if ([PageType.SUBREDDIT, PageType.HOME].includes(pageType)) {
      const subreddit = this.getSubreddit();
      const subredditSpecificSort = KeyStore.getBoolean(
        REMEMBER_POST_SUBREDDIT_SORT_KEY,
      )
        ? KeyStore.getString(makePostSubredditSortKey(subreddit))
        : null;
      const preferredSort =
        subredditSpecificSort ??
        KeyStore.getString(DEFAULT_POST_SORT_KEY) ??
        "default";
      if (preferredSort !== "default") {
        let time = undefined;
        if (preferredSort === "top") {
          const subredditSpecificTime = KeyStore.getBoolean(
            REMEMBER_POST_SUBREDDIT_SORT_KEY,
          )
            ? KeyStore.getString(makePostSubredditSortTopKey(subreddit))
            : null;
          time =
            subredditSpecificTime ??
            KeyStore.getString(DEFAULT_POST_SORT_TOP_KEY) ??
            "all";
        }
        this.changeSort(preferredSort, time);
      }
    }

    if (pageType === PageType.MULTIREDDIT) {
      const multiPath = this.getMultiredditPath();
      const multiSpecificSort = KeyStore.getBoolean(
        REMEMBER_MULTIREDDIT_SORT_KEY,
      )
        ? KeyStore.getString(makePostMultiredditSortKey(multiPath))
        : null;
      const preferredSort =
        multiSpecificSort ??
        KeyStore.getString(DEFAULT_MULTIREDDIT_SORT_KEY) ??
        "default";
      if (preferredSort !== "default") {
        let time = undefined;
        if (preferredSort === "top") {
          const multiSpecificTime = KeyStore.getBoolean(
            REMEMBER_MULTIREDDIT_SORT_KEY,
          )
            ? KeyStore.getString(makePostMultiredditSortTopKey(multiPath))
            : null;
          time =
            multiSpecificTime ??
            KeyStore.getString(DEFAULT_MULTIREDDIT_SORT_TOP_KEY) ??
            "all";
        }
        this.changeSort(preferredSort, time);
      }
    }

    if (pageType === PageType.POST_DETAILS) {
      const subreddit = this.getSubreddit();
      const subredditSpecificSort = KeyStore.getBoolean(
        REMEMBER_COMMENT_SUBREDDIT_SORT_KEY,
      )
        ? KeyStore.getString(makeCommentSubredditSortKey(subreddit))
        : null;
      const preferredSort =
        subredditSpecificSort ??
        KeyStore.getString(DEFAULT_COMMENT_SORT_KEY) ??
        "default";
      if (preferredSort !== "default") {
        this.changeSort(preferredSort);
      }
    }

    return this;
  }

  supportsSharingThemes(): boolean {
    const subreddit = this.getSubreddit().toLowerCase();
    return ["hydraclient", "hydrafeaturerequest", "hydrathemes"].includes(
      subreddit,
    );
  }

  isCombinedSubredditFeed(): boolean {
    const subreddit = this.getSubreddit().toLowerCase();
    return (
      this.getPageType() !== PageType.SUBREDDIT ||
      ["popular", "all"].includes(subreddit)
    );
  }
}
