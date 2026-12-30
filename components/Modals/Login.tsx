import Feather from "@react-native-vector-icons/feather";
import React, { useContext, useRef, useEffect, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { Touchable } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccountContext } from "../../contexts/AccountContext";
import { ModalContext } from "../../contexts/ModalContext";
import { ThemeContext } from "../../contexts/SettingsContexts/ThemeContext";
import { WebView } from "react-native-webview";
import RedditCookies from "../../utils/RedditCookies";
import { USER_AGENT } from "../../api/UserAgent";

const INJECTED_JAVASCRIPT = `
  const modifyThroughShadowDOM = (selector, styleOrFunction) => {
    const applyInTree = (root) => {
      try {
        // Regular DOM
        root.querySelectorAll(selector).forEach(el => {
          if (typeof styleOrFunction === 'function') {
            styleOrFunction(el);
          } else if (typeof styleOrFunction === 'object') {
            Object.assign(el.style, styleOrFunction);
          }
        });
        
        // Shadow DOM
        root.querySelectorAll('*').forEach(el => {
          if (el.shadowRoot) {
            applyInTree(el.shadowRoot);
          }
        });
      } catch (e) {
        console.warn('Error applying styles to elements:', e);
      }
    };
    
    applyInTree(document);
    
    // Watch for changes
    new MutationObserver(() => applyInTree(document))
      .observe(document.body, { childList: true, subtree: true });
  };

  modifyThroughShadowDOM(
    '.flex.justify-between.items-end.pt-lg.pb-xs',
    { display: 'none' },
  );

  modifyThroughShadowDOM(
    'h1.text-24.text-center.text-neutral-content-strong',
    { 'margin-top': '20px' },
  );

  modifyThroughShadowDOM(
    'auth-flow-manager',
    { 'z-index': 1 },
  );
`;

/**
 * Apple's and Google's sign in open a popup that messages window.opener.
 * WebView can't create real popups, so hand Reddit's page a fake window and
 * show the URL in a second WebView whose messages get relayed here.
 *
 * Google's popup answers over a MessagePort, which can't cross WebViews, so
 * each side gets a stand-in for the other's end of it.
 */
const REDDIT_POPUP_SHIM = `
  (() => {
    const post = (msg) => window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    const nativeOpen = window.open;
    let popup = null;
    let port = null;
    window.open = function (url, ...rest) {
      if (/^https:\\/\\/(appleid\\.apple|accounts\\.google)\\.com\\//.test(url)) {
        popup = {
          closed: false,
          focus() {},
          close() {
            if (this.closed) return;
            this.closed = true;
            post({ type: 'popupClose' });
          },
        };
        post({ type: 'popupOpen', url: String(url) });
        return popup;
      }
      return nativeOpen.call(window, url, ...rest);
    };
    window.__hydraPopup = {
      message: ({ data, origin }) => {
        const event = new MessageEvent('message', { data, origin });
        // The constructor only accepts real windows as the source.
        Object.defineProperty(event, 'source', {
          value: {
            postMessage: (reply, _origin, ports) => {
              port = ports?.[0];
              post({ type: 'popupReply', data: reply, origin: location.origin });
            },
          },
        });
        window.dispatchEvent(event);
      },
      portMessage: ({ data }) => port?.postMessage(data),
      // Apple JS polls popup.closed to detect the user backing out.
      closed: () => { if (popup) popup.closed = true; },
    };
  })();
  true;
`;

const POPUP_OPENER_SHIM = `
  (() => {
    const post = (type, data) => window.ReactNativeWebView.postMessage(
      JSON.stringify({ type, data, origin: location.origin }),
    );
    const opener = { closed: false, postMessage: (data) => post('message', data) };
    Object.defineProperty(window, 'opener', { configurable: true, get: () => opener });
    window.close = () => post('close');
    window.__hydraOpenerReply = ({ data, origin }) => {
      const event = new MessageEvent('message', { data, origin });
      // Not a real MessagePort: those deliver async, and Google closes the
      // popup right after sending the credential.
      Object.defineProperty(event, 'ports', {
        value: [{ postMessage: (data) => post('portMessage', data) }],
      });
      window.dispatchEvent(event);
    };
  })();
  true;
`;

const ALLOWED_URLS = [
  "reddit.com/login",
  "redditinc.com/policies/user-agreement",
  "redditinc.com/policies/privacy-policy",
  "reddit.com/policies/privacy-policy",
  "reddit.com/r/HydraClient",
];

export default function Login() {
  const { theme } = useContext(ThemeContext);
  const { logIn, doWithTempLogout } = useContext(AccountContext);
  const { setModal } = useContext(ModalContext);
  const [canShow, setCanShow] = useState(false);
  const [popupUrl, setPopupUrl] = useState<string | null>(null);
  const isApplePopup = popupUrl?.startsWith("https://appleid.apple.com/");

  const loginFinished = useRef(false);
  const resolver = useRef<((value: boolean) => void) | null>(null);
  const redditWebView = useRef<WebView<object>>(null);
  const popupWebView = useRef<WebView<object>>(null);

  const closePopup = () => {
    setPopupUrl(null);
    redditWebView.current?.injectJavaScript(
      "window.__hydraPopup?.closed(); true;",
    );
  };

  const handleLoginCanceled = () => {
    resolver.current?.(true);
    setModal(null);
  };

  const handleLoginFailed = () => {
    resolver.current?.(true);
    Alert.alert("Login failed", "Something went wrong");
  };

  const handleLoginFinished = async () => {
    if (loginFinished.current) return;
    loginFinished.current = true;
    setModal(null);
    const loginSuccess = await logIn();
    // null: the user picked another account meanwhile, so don't restore one.
    if (loginSuccess === false) {
      handleLoginFailed();
    } else {
      resolver.current?.(false);
    }
  };

  useEffect(() => {
    const promise = new Promise<boolean>(
      (resolve) => (resolver.current = resolve),
    );
    doWithTempLogout(() => {
      setCanShow(true);
      return promise;
    });
  }, []);

  useEffect(() => {
    /**
     * Backup method using polling to check if the session cookie has been set.
     * This is necessary because the onLoadStart event isn't triggering for all
     * users. I've been unable to reproduce the issue and it may be because Reddit
     * is running an experiment.
     */
    if (!canShow) return;
    const interval = setInterval(async () => {
      if (await RedditCookies.hasSessionCookieBeenSet()) {
        handleLoginFinished();
      }
    }, 500);
    return () => clearInterval(interval);
  }, [canShow]);

  return (
    <View style={styles.loginContainer}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.navbar}>
          <View style={styles.navbarTitleContainer}>
            <Text style={styles.navbarText}>
              {!popupUrl
                ? "Login"
                : isApplePopup
                  ? "Sign in with Apple"
                  : "Sign in with Google"}
            </Text>
          </View>
          <Touchable
            activeOpacity={0.2}
            animationDuration={{ in: 0, out: 150 }}
            onPress={() => (popupUrl ? closePopup() : handleLoginCanceled())}
            style={styles.closeButton}
            hitSlop={15}
          >
            <Feather name="x" size={24} color="white" />
          </Touchable>
        </View>
        <View style={styles.webViewContainer}>
          {!canShow ? (
            <ActivityIndicator size="small" color={theme.text} />
          ) : (
            <WebView
              ref={redditWebView}
              source={{
                uri: "https://www.reddit.com/login?dest=https://www.reddit.com/r/HydraClient",
              }}
              style={styles.webView}
              sharedCookiesEnabled={true}
              thirdPartyCookiesEnabled={true}
              onLoadStart={(event) => {
                if (
                  !ALLOWED_URLS.some((url) =>
                    event.nativeEvent.url.includes(url),
                  )
                ) {
                  handleLoginFinished();
                }
              }}
              userAgent={USER_AGENT}
              injectedJavaScript={INJECTED_JAVASCRIPT}
              injectedJavaScriptBeforeContentLoaded={REDDIT_POPUP_SHIM}
              // Injected js doesn't run unless you pass a function here.
              onMessage={(event) => {
                const message = JSON.parse(event.nativeEvent.data);
                if (message.type === "popupOpen") setPopupUrl(message.url);
                if (message.type === "popupClose") closePopup();
                if (message.type === "popupReply") {
                  popupWebView.current?.injectJavaScript(
                    `window.__hydraOpenerReply?.(${JSON.stringify(message)}); true;`,
                  );
                }
              }}
            />
          )}
          {popupUrl ? (
            <WebView
              ref={popupWebView}
              source={{ uri: popupUrl }}
              // style only reaches the inner native view; the wrapper is flex: 1.
              containerStyle={styles.popup}
              sharedCookiesEnabled={true}
              thirdPartyCookiesEnabled={true}
              // Google refuses Android WebViews that claim to be an iPhone.
              userAgent={
                Platform.OS === "android" && !isApplePopup
                  ? undefined
                  : USER_AGENT
              }
              injectedJavaScriptBeforeContentLoaded={POPUP_OPENER_SHIM}
              onMessage={(event) => {
                const message = JSON.parse(event.nativeEvent.data);
                if (message.type === "close") {
                  closePopup();
                } else {
                  redditWebView.current?.injectJavaScript(
                    `window.__hydraPopup?.${message.type}(${JSON.stringify(message)}); true;`,
                  );
                }
              }}
            />
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  loginContainer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: "black",
  },
  safeArea: {
    flex: 1,
  },
  navbar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    position: "relative",
    justifyContent: "flex-end",
    minHeight: 44,
  },
  navbarTitleContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 0,
  },
  navbarText: {
    color: "white",
    fontSize: 18,
    fontWeight: "500",
    textAlign: "center",
  },
  closeButton: {
    zIndex: 1,
    marginLeft: "auto",
  },
  webViewContainer: {
    flex: 1,
  },
  webView: {
    flex: 1,
  },
  popup: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
});
