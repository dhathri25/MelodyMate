let iframeApiPromise = null;

/**
 * Extract an 11-character YouTube video ID from a watch URL, short URL, embed URL, or bare ID.
 */
export const extractYouTubeVideoId = (value = "") => {
  const input = String(value || "").trim();
  if (!input) return "";

  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] || "";
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : "";
    }

    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = url.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) =>
        ["embed", "shorts", "live", "v"].includes(p)
      );
      if (embedIdx !== -1 && parts[embedIdx + 1]) {
        const candidate = parts[embedIdx + 1];
        return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : "";
      }
    }
  } catch {
    // Ignore non-URL strings
  }

  return "";
};

/**
 * Load the official YouTube IFrame Player API once per page lifecycle.
 */
export const loadYouTubeIframeApi = () => {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required for YouTube player"));
  }

  if (window.YT && typeof window.YT.Player === "function") {
    return Promise.resolve(window.YT);
  }

  if (iframeApiPromise) {
    return iframeApiPromise;
  }

  iframeApiPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;

    const handleReady = () => {
      if (typeof prevReady === "function") {
        try {
          prevReady();
        } catch {
          // Ignore prior callback error
        }
      }
      if (window.YT && typeof window.YT.Player === "function") {
        resolve(window.YT);
      } else {
        iframeApiPromise = null;
        reject(new Error("YouTube IFrame API initialized without YT.Player"));
      }
    };

    window.onYouTubeIframeAPIReady = handleReady;

    const existingScript = document.querySelector(
      'script[src*="youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        iframeApiPromise = null;
        reject(new Error("Failed to load YouTube IFrame Player API"));
      };
      document.head.appendChild(script);
    }

    // Timeout safeguard if the script never triggers ready
    window.setTimeout(() => {
      if (window.YT && typeof window.YT.Player === "function") {
        resolve(window.YT);
      }
    }, 8000);
  });

  return iframeApiPromise;
};
