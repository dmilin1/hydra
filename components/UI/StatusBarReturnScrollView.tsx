import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  ScrollViewInstance,
  ScrollViewProps,
} from "react-native";

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

const NUDGE = 1;

/**
 * ScrollView where a second status bar tap undoes the first one's scroll to
 * top. UIKit ignores the tap when the content is already at the top, so the
 * list is left a point below it to keep the second tap detectable.
 */
export default function StatusBarReturnScrollView({
  ref,
  ...props
}: ScrollViewProps & { ref?: React.Ref<ScrollViewInstance> }) {
  const scrollView = useRef<ScrollViewInstance>(null);
  useImperativeHandle(ref, () => scrollView.current!, []);

  const restingY = useRef<number | null>(null);
  const returnTo = useRef<{ y: number; top: number } | null>(null);
  const isUndoingInterrupt = useRef(false);
  const [nudgeY, setNudgeY] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (nudgeY === null) return;
    scrollView.current?.scrollTo({ y: nudgeY, animated: false });
  }, [nudgeY]);

  const isBelow = (y: number, top: number) => y > top + NUDGE * 2;

  // Also fires after programmatic scrolls, including the nudge
  const onMomentumScrollEnd = (e: ScrollEvent) => {
    const { y } = e.nativeEvent.contentOffset;
    restingY.current = y;
    isUndoingInterrupt.current = false;
    if (returnTo.current && isBelow(y, returnTo.current.top))
      returnTo.current = null;
    setNudgeY(null);
    props.onMomentumScrollEnd?.(e);
  };

  // onScrollToTop waits for UIKit's full animation, even over the nudge, so the
  // second tap is caught on its first frame. Only drags and status bar taps
  // clear responderIgnoreScroll, and a drag has already cleared returnTo.
  const onScroll = (e: ScrollEvent) => {
    if (returnTo.current && e.nativeEvent.responderIgnoreScroll === false) {
      scrollView.current?.scrollTo({ y: returnTo.current.y, animated: true });
      returnTo.current = null;
    }
    props.onScroll?.(e);
  };

  const onScrollToTop = (e: ScrollEvent) => {
    const { y } = e.nativeEvent.contentOffset;
    if (restingY.current !== null && isBelow(restingY.current, y)) {
      // The top is never past 0, so this is a second tap interrupting the first
      // one's scroll. Undoing it interrupts UIKit again, which also lands here.
      if (isBelow(y, 0)) {
        if (isUndoingInterrupt.current) return;
        isUndoingInterrupt.current = true;
        scrollView.current?.scrollTo({ y: restingY.current, animated: true });
        return;
      }
      returnTo.current = { y: restingY.current, top: y };
      setNudgeY(y + NUDGE);
    } else {
      // UIKit may report the end of an interrupting return scroll here
      restingY.current = y;
    }
    props.onScrollToTop?.(e);
  };

  // Positions past the end belong to content that's gone, e.g. a feed clearing
  // for a new sort
  const onContentSizeChange = (width: number, height: number) => {
    if (returnTo.current && returnTo.current.y > height)
      returnTo.current = null;
    if (restingY.current !== null && restingY.current > height)
      restingY.current = null;
    props.onContentSizeChange?.(width, height);
  };

  return (
    <ScrollView
      {...props}
      ref={scrollView}
      // scrollTo clamps to 0, but the top is negative under a glass header
      scrollToOverflowEnabled={nudgeY !== null || props.scrollToOverflowEnabled}
      onContentSizeChange={onContentSizeChange}
      onScroll={onScroll}
      onScrollBeginDrag={(e) => {
        returnTo.current = null;
        isUndoingInterrupt.current = false;
        props.onScrollBeginDrag?.(e);
      }}
      onScrollEndDrag={(e) => {
        // The target covers a status bar tap that interrupts the momentum
        const { targetContentOffset, contentOffset } = e.nativeEvent;
        restingY.current = (targetContentOffset ?? contentOffset).y;
        props.onScrollEndDrag?.(e);
      }}
      onMomentumScrollEnd={onMomentumScrollEnd}
      onScrollToTop={onScrollToTop}
    />
  );
}
