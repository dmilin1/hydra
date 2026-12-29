import { assertOk, defineOperation, defineQuery, gql } from "./GqlApi";
import { getAvailableSubreddit } from "./SubredditAccess";
import {
  formatFollowedUser,
  formatSubredditBase,
  sortByName,
} from "./Subreddits";
import { webGql } from "./WebGqlApi";
import { Multi } from "../Multireddit";
import { SubredditListItem } from "../Subreddits";

const MyAuthoredMultireddits = defineQuery(
  "MyAuthoredMultireddits",
  "39752da7022860e18d1b899324d28ee4cd2571e07f8fa2049a6905d525e4f9b7",
);

const MultiredditByPath = defineQuery(
  "MultiredditByPath",
  "ed0fc1586a461bc45acefea091c6ccf272548b59994e4943a37c5505b99fa4eb",
);

const AddSubredditsToMultireddit = defineOperation(
  "AddSubredditsToMultireddit",
  "3dbe9de6840b240e9e45480e384fdc52dd3ea633afd18b1984a8d3dc0381fb3e",
);

const GetProfilePostFlairTemplates = defineQuery(
  "GetProfilePostFlairTemplates",
  "2802ebddb0635b51e36e2b6e49002f184e78df0fd5c433105a0070859d71c239",
);

function formatMulti(node: any): Multi {
  return {
    id: node.name,
    type: "multi",
    name: node.displayName,
    iconURL: node.icon,
    url: node.path,
    subreddits: [
      ...(node.subreddits?.edges ?? [])
        .map((edge: any) => edge?.node)
        .filter((subreddit: any) => subreddit?.name)
        .map(formatSubredditBase),
      ...(node.profiles?.edges ?? [])
        .map((edge: any) => edge?.node)
        .filter((profile: any) => profile?.redditorInfo?.name)
        .map((profile: any) =>
          formatFollowedUser(profile.redditorInfo.name, profile),
        ),
    ].sort(sortByName),
  };
}

/**
 * The multireddits the user created (not ones they follow), like Reddit's
 * old /api/multi/mine.
 */
export async function getMyMultis(): Promise<Multi[]> {
  const multis: Multi[] = [];
  let after: string | null = null;
  do {
    const data: any = await gql(MyAuthoredMultireddits, {
      withSubreddits: true,
      after,
    });
    const page = data.identity?.authoredMultireddits;
    for (const edge of page?.edges ?? []) {
      if (edge?.node) multis.push(formatMulti(edge.node));
    }
    after = page?.pageInfo?.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return multis;
}

/**
 * The names of the subreddits and profiles (u_<name>) in any multireddit the
 * user can see, not just their own. `multiPath` is <user>/<multireddit>.
 */
export async function getMultiSubredditNames(
  multiPath: string,
): Promise<string[]> {
  const [user, name] = multiPath.split("/");
  const data = await gql(MultiredditByPath, {
    // Reddit only finds it without a leading slash.
    path: `user/${user}/m/${name}`,
    withSubreddits: true,
  });
  if (!data.multireddit) {
    throw new Error("This multireddit is private or doesn't exist");
  }
  return formatMulti(data.multireddit).subreddits.map(
    (subreddit) => subreddit.name,
  );
}

/**
 * A user's profile as a multireddit entry. Profiles are subreddits named
 * u_<name>, but SubredditInfoByName doesn't find them; this is the cheapest
 * of the app's queries that returns a profile's id by username.
 */
async function getProfileListItem(userName: string) {
  const data = await gql(GetProfilePostFlairTemplates, {
    username: userName,
    range: "ALL",
  });
  const profile = data.redditorInfoByName?.profileInfo;
  if (!profile?.id) {
    throw new Error(`u/${userName} does not exist`);
  }
  return formatFollowedUser(userName, profile);
}

/**
 * Adds a subreddit, or a user's profile (u_<name>), to one of the user's
 * multireddits. Returns the added item, so callers can update their copy of
 * the multireddit: right after the change, Reddit can still return the old
 * list.
 */
export async function addToMulti(
  multi: Multi,
  subredditName: string,
): Promise<SubredditListItem> {
  // Subreddit names can't start with u_, so these are always users.
  const userName = subredditName.match(/^u_(.+)$/)?.[1];
  const added = userName
    ? await getProfileListItem(userName)
    : formatSubredditBase(await getAvailableSubreddit(subredditName));
  const data = await gql(AddSubredditsToMultireddit, {
    // multiLabel is the multireddit's path, not its name.
    input: { multiLabel: multi.url, subredditIds: [`t5_${added.id}`] },
  });
  const result = data.addSubredditsToMultireddit;
  assertOk(result, "Failed to add to multireddit");
  return added;
}

/**
 * Removes a subreddit from one of the user's multireddits. Reddit's app can't
 * do this, so it goes through the website's operation.
 */
export async function removeFromMulti(
  multi: Multi,
  subreddit: SubredditListItem,
): Promise<void> {
  const data = await webGql("CustomFeedRemoveSubreddits", {
    label: multi.url,
    subredditIds: [`t5_${subreddit.id}`],
  });
  assertOk(
    data.deleteSubredditsFromMultireddit,
    "Failed to remove from multireddit",
  );
}
