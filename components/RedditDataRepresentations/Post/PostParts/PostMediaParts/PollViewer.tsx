import Feather from "@react-native-vector-icons/feather";
import React, { useContext, useState } from "react";
import { StyleSheet, View, Text } from "react-native";
import { Touchable } from "react-native-gesture-handler";

import { voteInPoll } from "../../../../../api/gql/Vote";
import { Poll } from "../../../../../api/Posts";
import { ThemeContext } from "../../../../../contexts/SettingsContexts/ThemeContext";
import Time from "../../../../../utils/Time";
import useWriteWithToast from "../../../../../utils/useWriteWithToast";

type PollViewerProps = {
  postName: string;
  poll: Poll;
  /** Without it, the poll can't be voted in. */
  onVoted?: (poll: Poll) => void;
};

export default function PollViewer({
  postName,
  poll,
  onVoted,
}: PollViewerProps) {
  const { theme } = useContext(ThemeContext);
  const runWrite = useWriteWithToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const [now] = useState(Date.now);

  const { voteCount } = poll;
  const isOpen = poll.votingEndsAt > now;
  const canVote = !!onVoted && isOpen && !poll.selectedOptionId;
  const canSubmit = !!selectedId && !isVoting;

  const timeToEnd = new Time(poll.votingEndsAt).prettyTimeSince(new Date(now));
  const status = isOpen ? `Closes in ${timeToEnd}` : `Closed ${timeToEnd} ago`;

  const submitVote = async () => {
    if (!onVoted || !selectedId || isVoting) return;
    setIsVoting(true);
    const newPoll = await runWrite("vote", () =>
      voteInPoll(postName, poll, selectedId),
    );
    setIsVoting(false);
    if (newPoll) onVoted(newPoll);
  };

  return (
    <View style={[styles.pollContainer, { borderColor: theme.tint }]}>
      <View style={[styles.statusContainer, { borderColor: theme.tint }]}>
        <Text style={{ color: theme.subtleText }}>
          {voteCount !== null &&
            `${voteCount.toLocaleString()} ${voteCount === 1 ? "vote" : "votes"}  •  `}
          {status}
        </Text>
      </View>
      <View style={styles.optionsContainer}>
        {poll.options.map((option) => {
          if (voteCount !== null) {
            const votes = option.voteCount ?? 0;
            const percent = voteCount
              ? Math.round((votes / voteCount) * 100)
              : 0;
            const isChosen = option.id === poll.selectedOptionId;
            return (
              <View
                key={option.id}
                style={[styles.result, { backgroundColor: theme.tint }]}
                accessible={true}
                accessibilityLabel={`${option.text}, ${percent}%, ${votes} ${votes === 1 ? "vote" : "votes"}${isChosen ? ", your vote" : ""}`}
              >
                <View
                  style={[
                    styles.resultBar,
                    {
                      width: `${percent}%`,
                      backgroundColor: theme.iconPrimary,
                      opacity: isChosen ? 0.5 : 0.25,
                    },
                  ]}
                />
                <Text style={[styles.optionText, { color: theme.text }]}>
                  {option.text}
                </Text>
                {isChosen && (
                  <Feather name="check" size={16} color={theme.text} />
                )}
                <Text style={{ color: theme.subtleText }}>
                  {votes.toLocaleString()}
                </Text>
                <Text style={[styles.percent, { color: theme.text }]}>
                  {percent}%
                </Text>
              </View>
            );
          }
          return (
            <Touchable
              key={option.id}
              style={styles.option}
              activeOpacity={0.8}
              animationDuration={{ in: 0, out: 150 }}
              disabled={!canVote || isVoting}
              onPress={() => setSelectedId(option.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selectedId === option.id }}
            >
              {canVote && (
                <View
                  // Flattened, the dot would be inserted into the Touchable
                  // and drawn below this view. See PostMedia's blur cover.
                  collapsable={false}
                  style={[
                    styles.radioButton,
                    {
                      borderColor: theme.subtleText,
                      backgroundColor: theme.tint,
                    },
                  ]}
                >
                  {selectedId === option.id && (
                    <View
                      style={[
                        styles.radioButtonInner,
                        { backgroundColor: theme.iconPrimary },
                      ]}
                    />
                  )}
                </View>
              )}
              <Text style={[styles.optionText, { color: theme.text }]}>
                {option.text}
              </Text>
            </Touchable>
          );
        })}
      </View>
      {canVote && (
        <View style={[styles.voteContainer, { borderColor: theme.tint }]}>
          <Touchable
            style={[
              styles.voteButton,
              { backgroundColor: theme.tint, opacity: canSubmit ? 1 : 0.5 },
            ]}
            activeOpacity={0.8}
            animationDuration={{ in: 0, out: 150 }}
            disabled={!canSubmit}
            onPress={submitVote}
            hitSlop={5}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
          >
            <Text
              style={[styles.voteButtonText, { color: theme.iconOrTextButton }]}
            >
              {isVoting ? "Voting..." : "Vote"}
            </Text>
          </Touchable>
          <Text style={[styles.hint, { color: theme.subtleText }]}>
            Results appear after you vote or when the poll closes
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pollContainer: {
    borderWidth: 2,
    borderRadius: 5,
  },
  statusContainer: {
    padding: 5,
    paddingLeft: 10,
    borderBottomWidth: 2,
  },
  optionsContainer: {
    padding: 10,
    gap: 5,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 5,
  },
  optionText: {
    flex: 1,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderRadius: 100,
    padding: 2,
    marginRight: 10,
  },
  radioButtonInner: {
    flex: 1,
    width: "100%",
    borderRadius: 100,
  },
  result: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 5,
    overflow: "hidden",
  },
  resultBar: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
  },
  percent: {
    minWidth: 38,
    textAlign: "right",
    fontWeight: "600",
  },
  voteContainer: {
    padding: 8,
    borderTopWidth: 2,
    alignItems: "center",
    gap: 6,
  },
  voteButton: {
    width: 150,
    height: 30,
    padding: 5,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  voteButtonText: {
    fontWeight: "600",
  },
  hint: {
    fontSize: 12,
    textAlign: "center",
  },
});
