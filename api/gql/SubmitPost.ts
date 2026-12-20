import { useEffect, useState } from "react";

import { defineOperation, defineQuery, gql } from "./GqlApi";
import { getSubredditInfo } from "./SubredditAccess";
import { modifyStat, Stat } from "../../db/functions/Stats";

export class CaptchaError extends Error {}

const CreateSubredditPost = defineOperation(
  "CreateSubredditPost",
  "637a0679b68fc92f3372181ea344ce3ce29cd95bccd2e65f9cad8fb08ddafdd2",
);

const GetPostRequirements = defineQuery(
  "GetPostRequirements",
  "14fa43cbc60350ab4e53884daf2237da0df83eebe6ed3b90ee79938455f0b9db",
);

export type PostRequirements = {
  isFlairRequired: boolean;
  bodyPolicy: "NONE" | "REQUIRED" | "NOT_ALLOWED";
};

/**
 * A subreddit's rules for new posts. Reddit rejects a post that breaks them
 * with a bare HTTP 400 INVALID_INPUT, so the composer has to check them first.
 */
export async function getPostRequirements(
  subreddit: string,
): Promise<PostRequirements | null> {
  const info = await getSubredditInfo(subreddit);
  if (!info?.id) return null;
  const data = await gql(GetPostRequirements, { subredditId: info.id });
  const requirements = data.subredditInfoById?.postRequirements;
  if (!requirements) return null;
  return {
    isFlairRequired: !!requirements.isFlairRequired,
    bodyPolicy:
      requirements.bodyRestrictionPolicy === "REQUIRED" ||
      requirements.bodyRestrictionPolicy === "NOT_ALLOWED"
        ? requirements.bodyRestrictionPolicy
        : "NONE",
  };
}

export function usePostRequirements(
  subreddit: string,
): PostRequirements | null {
  const [requirements, setRequirements] = useState<PostRequirements | null>(
    null,
  );

  useEffect(() => {
    setRequirements(null);
    // Without them, posting still works; Reddit's error is just less clear.
    getPostRequirements(subreddit)
      .then(setRequirements)
      .catch(() => {});
  }, [subreddit]);

  return requirements;
}

function randomId(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

type OperationError = { message?: string; code?: string; field?: string };

/**
 * Submits a post. `body` is markdown; link and image posts can have one too,
 * unless the subreddit's bodyPolicy is NOT_ALLOWED. `url` is the link for
 * "link" posts and the uploaded image (from uploadImage() in ./Media) for
 * "image" posts. Returns the new post's URL.
 *
 * Throws CaptchaError when Reddit asks for a captcha, and an error with
 * Reddit's message when it rejects the post.
 */
export async function submitPost(
  subreddit: string,
  kind: "self" | "link" | "image",
  title: string,
  body: string,
  url: string,
  flairId?: string,
  sendReplies = true,
): Promise<string> {
  const data = await gql(CreateSubredditPost, {
    input: {
      subredditName: subreddit,
      title,
      isSpoiler: false,
      isNsfw: false,
      isSendReplies: sendReplies,
      isResubmit: true,
      isCommercialCommunication: false,
      isClubContent: false,
      postSet: {},
      correlationId: randomId(),
      // FlairInput {id, text}: PostFlairInput's `templateId` is rejected here
      // as INVALID_INPUT.
      ...(flairId ? { flair: { id: flairId } } : {}),
      ...(kind === "link"
        ? { link: { url } }
        : kind === "image"
          ? { image: { url } }
          : {}),
      // Like the official app, a media post only sends content when it has a body.
      ...(kind === "self" || body.trim()
        ? { content: { markdown: body } }
        : {}),
    },
  });
  const result = data.createSubredditPost;
  const errors: OperationError[] = [
    ...(result?.fieldErrors ?? []),
    ...(result?.errors ?? []),
  ];
  if (
    errors.some((error) =>
      `${error.code} ${error.field} ${error.message}`
        .toLowerCase()
        .includes("captcha"),
    )
  ) {
    throw new CaptchaError("Invalid captcha");
  }
  const message = errors.find((error) => error.message)?.message;
  if (message) {
    throw new Error(message);
  }
  const post = result?.post;
  if (!result?.ok || !post?.id) {
    throw new Error("Unknown error when submitting post");
  }
  modifyStat(Stat.POSTS_CREATED, 1);
  // post.url is a placeholder (https://www.reddit.com/self) for text posts.
  const postSubreddit = post.subreddit?.name ?? subreddit;
  return `https://www.reddit.com/r/${postSubreddit}/comments/${post.id.replace(/^t3_/, "")}/`;
}
