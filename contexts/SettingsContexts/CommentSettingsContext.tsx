import { createContext } from "react";
import { useMMKVBoolean } from "react-native-mmkv";

const initialValues = {
  voteIndicator: false,
  collapseAutoModerator: true,
  commentFlairs: true,
  showCommentAwards: true,
  showCommentSummary: true,
  collapseCommentSummary: false,
  tapToCollapseComment: true,
  collapseChildrenOnly: false,
  showScrollToNextButton: true,
};

const initialCommentSettingsContext = {
  ...initialValues,
  toggleVoteIndicator: (_newValue?: boolean) => {},
  toggleCollapseAutoModerator: (_newValue?: boolean) => {},
  toggleCommentFlairs: (_newValue?: boolean) => {},
  toggleShowCommentAwards: (_newValue?: boolean) => {},
  toggleShowCommentSummary: (_newValue?: boolean) => {},
  toggleCollapseCommentSummary: (_newValue?: boolean) => {},
  toggleTapToCollapseComment: (_newValue?: boolean) => {},
  toggleCollapseChildrenOnly: (_newValue?: boolean) => {},
  toggleShowScrollToNextButton: (_newValue?: boolean) => {},
};

export const CommentSettingsContext = createContext(
  initialCommentSettingsContext,
);

export function CommentSettingsProvider({ children }: React.PropsWithChildren) {
  const [voteIndicator, setVoteIndicator] = useMMKVBoolean("voteIndicator");
  const [storedCollapseAutoModerator, setCollapseAutoModerator] =
    useMMKVBoolean("collapseAutoModerator");
  const collapseAutoModerator =
    storedCollapseAutoModerator ?? initialValues.collapseAutoModerator;

  const [storedCommentFlairs, setCommentFlairs] =
    useMMKVBoolean("commentFlairs");
  const commentFlairs = storedCommentFlairs ?? initialValues.commentFlairs;

  const [storedShowCommentAwards, setShowCommentAwards] =
    useMMKVBoolean("showCommentAwards");
  const showCommentAwards =
    storedShowCommentAwards ?? initialValues.showCommentAwards;

  const [storedShowCommentSummary, setShowCommentSummary] =
    useMMKVBoolean("showCommentSummary");
  const showCommentSummary =
    storedShowCommentSummary ?? initialValues.showCommentSummary;

  const [storedCollapseCommentSummary, setCollapseCommentSummary] =
    useMMKVBoolean("collapseCommentSummary");
  const collapseCommentSummary =
    storedCollapseCommentSummary ?? initialValues.collapseCommentSummary;

  const [storedTapToCollapseComment, setTapToCollapseComment] = useMMKVBoolean(
    "tapToCollapseComment",
  );
  const tapToCollapseComment =
    storedTapToCollapseComment ?? initialValues.tapToCollapseComment;

  const [storedCollapseChildrenOnly, setCollapseChildrenOnly] = useMMKVBoolean(
    "collapseChildrenOnly",
  );
  const collapseChildrenOnly =
    storedCollapseChildrenOnly ?? initialValues.collapseChildrenOnly;

  const [storedShowScrollToNextButton, setShowScrollToNextButton] =
    useMMKVBoolean("showScrollToNextButton");
  const showScrollToNextButton =
    storedShowScrollToNextButton ?? initialValues.showScrollToNextButton;

  return (
    <CommentSettingsContext.Provider
      value={{
        voteIndicator: voteIndicator ?? initialValues.voteIndicator,
        toggleVoteIndicator: (newValue = !voteIndicator) =>
          setVoteIndicator(newValue),

        collapseAutoModerator,
        toggleCollapseAutoModerator: (newValue = !collapseAutoModerator) =>
          setCollapseAutoModerator(newValue),

        commentFlairs,
        toggleCommentFlairs: (newValue = !commentFlairs) =>
          setCommentFlairs(newValue),

        showCommentAwards,
        toggleShowCommentAwards: (newValue = !showCommentAwards) =>
          setShowCommentAwards(newValue),

        showCommentSummary,
        toggleShowCommentSummary: (newValue = !showCommentSummary) =>
          setShowCommentSummary(newValue),

        collapseCommentSummary,
        toggleCollapseCommentSummary: (newValue = !collapseCommentSummary) =>
          setCollapseCommentSummary(newValue),

        tapToCollapseComment:
          tapToCollapseComment ?? initialValues.tapToCollapseComment,
        toggleTapToCollapseComment: (newValue = !tapToCollapseComment) =>
          setTapToCollapseComment(newValue),

        collapseChildrenOnly,
        toggleCollapseChildrenOnly: (newValue = !collapseChildrenOnly) =>
          setCollapseChildrenOnly(newValue),

        showScrollToNextButton,
        toggleShowScrollToNextButton: (newValue = !showScrollToNextButton) =>
          setShowScrollToNextButton(newValue),
      }}
    >
      {children}
    </CommentSettingsContext.Provider>
  );
}
