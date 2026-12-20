import { useEffect, useState } from "react";

import { defineOperation, defineQuery, gql } from "./GqlApi";
import { UploadedImage } from "./Media";
import { modifyStat, Stat } from "../../db/functions/Stats";

export class CaptchaError extends Error {}

const CreateSubredditPost = defineOperation(
  "CreateSubredditPost",
  "637a0679b68fc92f3372181ea344ce3ce29cd95bccd2e65f9cad8fb08ddafdd2",
);

// The app's post composer query: the subreddit's post rules and post types.
const PostComposerCommunity = defineQuery(
  "PostComposerCommunity",
  "f1a29ca73fcaa3acf880a71516c7216a73659bcc2284eabcbacd58c683608c07",
);

/** The app's limit when a subreddit sets none. */
export const MAX_GALLERY_IMAGES = 20;

export type PostRequirements = {
  isFlairRequired: boolean;
  bodyPolicy: "NONE" | "REQUIRED" | "NOT_ALLOWED";
  /** 1 when the subreddit doesn't allow galleries. */
  maxImages: number;
  /** For galleries, i.e. posts with more than one image. */
  minGalleryImages: number;
};

/**
 * A subreddit's rules for new posts. Reddit rejects a post that breaks most of
 * them with a bare HTTP 400 INVALID_INPUT, and doesn't check gallery rules at
 * all, so the composer has to check them first.
 */
export async function getPostRequirements(
  subreddit: string,
): Promise<PostRequirements | null> {
  const data = await gql(PostComposerCommunity, {
    name: subreddit,
    includeAllowedPostCapabilities: false,
    includePostingEligibilityCriteria: false,
  });
  const info = data.subredditInfoByName;
  const requirements = info?.postRequirements;
  if (!requirements) return null;
  return {
    isFlairRequired: !!requirements.isFlairRequired,
    bodyPolicy:
      requirements.bodyRestrictionPolicy === "REQUIRED" ||
      requirements.bodyRestrictionPolicy === "NOT_ALLOWED"
        ? requirements.bodyRestrictionPolicy
        : "NONE",
    maxImages: info.allAllowedPostTypes?.includes("GALLERY")
      ? (requirements.galleryMaxItems ?? MAX_GALLERY_IMAGES)
      : 1,
    minGalleryImages: requirements.galleryMinItems ?? 2,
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

export type PostAttachment =
  | { kind: "self" }
  | { kind: "link"; url: string }
  /** From uploadImages() in ./Media. More than one image makes a gallery. */
  | { kind: "image"; images: UploadedImage[] };

/**
 * Submits a post. `body` is markdown; link and image posts can have one too,
 * unless the subreddit's bodyPolicy is NOT_ALLOWED. Returns the new post's URL.
 *
 * Throws CaptchaError when Reddit asks for a captcha, and an error with
 * Reddit's message when it rejects the post.
 */
export async function submitPost(
  subreddit: string,
  title: string,
  body: string,
  attachment: PostAttachment,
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
      ...(attachment.kind === "link"
        ? { link: { url: attachment.url } }
        : attachment.kind === "image"
          ? // Like the official app: one image is an image post, more a gallery.
            attachment.images.length > 1
            ? {
                gallery: {
                  items: attachment.images.map(({ mediaId }) => ({ mediaId })),
                },
              }
            : { image: { url: attachment.images[0]?.url } }
          : {}),
      // Like the official app, a media post only sends content when it has a body.
      ...(attachment.kind === "self" || body.trim()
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
