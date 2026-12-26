import { useFocusEffect } from "@react-navigation/native";
import { useCallback } from "react";

type TabPressHandler = () => boolean;

let focusedPageHandler: TabPressHandler | null = null;

export const handlePageTabPress = () => focusedPageHandler?.() ?? false;

export function usePageTabPress(handler: TabPressHandler) {
  useFocusEffect(
    useCallback(() => {
      focusedPageHandler = handler;
      return () => {
        if (focusedPageHandler === handler) focusedPageHandler = null;
      };
    }, [handler]),
  );
}
