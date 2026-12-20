import React, {
  createContext,
  Dispatch,
  PropsWithChildren,
  SetStateAction,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import UpdateInfo, {
  LAST_SEEN_UPDATE_KEY,
  updateInfo,
} from "../components/Modals/StartupModals/UpdateInfo";
import { getStat, Stat } from "../db/functions/Stats";
import KeyStore from "../utils/KeyStore";
import PromptForReview, {
  STORE_REVIEW_REQUESTED_KEY,
} from "../components/Modals/StartupModals/PromptForReview";
import GetHydraPro, {
  HYDRA_PRO_LAST_OFFERED_KEY,
} from "../components/Modals/StartupModals/GetHydraPro";
import Welcome from "../components/Modals/StartupModals/Welcome";
import { AccountContext } from "./AccountContext";
import { SubscriptionsContext } from "./SubscriptionsContext";

export type ModalId =
  | "welcome"
  | "updateInfo"
  | "promptForReview"
  | "getHydraPro";

const initialState = {
  startupModal: null as ModalId | null,
  setStartupModal: (() => {}) as Dispatch<SetStateAction<ModalId | null>>,
};

export const StartupModalContext = createContext(initialState);

export function StartupModalProvider({ children }: PropsWithChildren) {
  const [startupModal, setStartupModal] = useState(initialState.startupModal);
  const { purchasesInitialized, isPro } = useContext(SubscriptionsContext);
  const { loginInitialized, currentUser } = useContext(AccountContext);
  const hasShownStartupModal = useRef(false);

  const [now] = useState(() => Date.now());

  const modals: { id: ModalId; wantsToShow: boolean }[] = [
    {
      id: "welcome",
      wantsToShow:
        !currentUser &&
        !KeyStore.getString("usernames") &&
        !KeyStore.getString(LAST_SEEN_UPDATE_KEY),
    },
    {
      id: "updateInfo",
      wantsToShow:
        KeyStore.getString(LAST_SEEN_UPDATE_KEY) !== updateInfo.updateKey,
    },
    {
      id: "promptForReview",
      wantsToShow:
        (getStat(Stat.APP_LAUNCHES) ?? 0) > 30 &&
        !KeyStore.getBoolean(STORE_REVIEW_REQUESTED_KEY),
    },
    {
      id: "getHydraPro",
      wantsToShow:
        !isPro &&
        (getStat(Stat.APP_LAUNCHES) ?? 0) > 50 &&
        (KeyStore.getNumber(HYDRA_PRO_LAST_OFFERED_KEY) ?? 0) <
          now - 1000 * 60 * 60 * 24 * 90,
    },
  ];

  useEffect(() => {
    if (!loginInitialized || hasShownStartupModal.current) return;
    const modal = modals.find((modal) => modal.wantsToShow);
    // Purchases load over the network, welcome doesn't need them, and we want it to show instantly
    if (modal?.id !== "welcome" && !purchasesInitialized) return;
    hasShownStartupModal.current = true;
    if (modal) {
      setStartupModal(modal.id);
    }
  }, [loginInitialized, purchasesInitialized]);

  return (
    <StartupModalContext.Provider value={{ startupModal, setStartupModal }}>
      {children}
      {startupModal === "welcome" && (
        <Welcome onExit={() => setStartupModal(null)} />
      )}
      {startupModal === "updateInfo" && (
        <UpdateInfo onExit={() => setStartupModal(null)} />
      )}
      {startupModal === "promptForReview" && (
        <PromptForReview onExit={() => setStartupModal(null)} />
      )}
      {startupModal === "getHydraPro" && (
        <GetHydraPro onExit={() => setStartupModal(null)} />
      )}
    </StartupModalContext.Provider>
  );
}
