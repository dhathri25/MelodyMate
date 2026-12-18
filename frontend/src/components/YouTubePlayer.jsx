import React, { useEffect, useRef, useState } from "react";
import { FiMaximize2, FiMinimize2, FiSkipForward, FiX } from "react-icons/fi";
import { catalogApi } from "../api/services";
import { usePlayer } from "../context/PlayerContext";
import { loadYouTubeIframeApi } from "../utils/youtube";

const YOUTUBE_ERROR_MESSAGES = {
  2: "Invalid YouTube video parameter.",
  5: "HTML5 player error while loading this video.",
  100: "This YouTube video was removed or marked private.",
  101: "Video owner disabled embedded playback.",
  150: "Video owner disabled embedded playback.",
};

const YouTubePlayer = () => {
  const {
    currentSong,
    playSequenceId,
    playbackError,
    playNext,
    stopPlayback,
    registerYouTubeController,
    reportYouTubeState,
    handleYouTubeEnded,
  } = usePlayer();

  const [expanded, setExpanded] = useState(false);
  const containerHostRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const readyRef = useRef(false);
  const pendingVideoIdRef = useRef("");

  const isYouTubeActive =
    currentSong?.sourceType === "youtube" && Boolean(currentSong?.youtubeVideoId);
  const activeVideoId = isYouTubeActive ? currentSong.youtubeVideoId : "";

  useEffect(() => {
    const unregister = registerYouTubeController({
      play: () => {
        if (readyRef.current && ytPlayerRef.current?.playVideo) {
          ytPlayerRef.current.playVideo();
        }
      },
      pause: () => {
        if (readyRef.current && ytPlayerRef.current?.pauseVideo) {
          ytPlayerRef.current.pauseVideo();
        }
      },
      seekTo: (seconds) => {
        if (readyRef.current && ytPlayerRef.current?.seekTo) {
          ytPlayerRef.current.seekTo(seconds, true);
        }
      },
      stop: () => {
        pendingVideoIdRef.current = "";
        if (ytPlayerRef.current?.stopVideo) {
          try {
            ytPlayerRef.current.stopVideo();
          } catch {
            // Ignore already destroyed player
          }
        }
      },
    });

    return unregister;
  }, [registerYouTubeController]);

  useEffect(() => {
    if (!isYouTubeActive || !activeVideoId) {
      pendingVideoIdRef.current = "";
      if (ytPlayerRef.current?.destroy) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore teardown error
        }
      }
      ytPlayerRef.current = null;
      readyRef.current = false;
      return;
    }

    let cancelled = false;
    pendingVideoIdRef.current = activeVideoId;

    const initOrLoad = async () => {
      try {
        const YT = await loadYouTubeIframeApi();
        if (cancelled || !containerHostRef.current) return;

        if (ytPlayerRef.current && readyRef.current) {
          ytPlayerRef.current.loadVideoById({ videoId: activeVideoId });
          return;
        }

        if (ytPlayerRef.current?.destroy) {
          try {
            ytPlayerRef.current.destroy();
          } catch {
            // Ignore
          }
          ytPlayerRef.current = null;
          readyRef.current = false;
        }

        containerHostRef.current.innerHTML = "";
        const mountEl = document.createElement("div");
        containerHostRef.current.appendChild(mountEl);

        ytPlayerRef.current = new YT.Player(mountEl, {
          width: "100%",
          height: "100%",
          videoId: activeVideoId,
          playerVars: {
            autoplay: 1,
            controls: 1,
            playsinline: 1,
            rel: 0,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              readyRef.current = true;
              const vidToLoad = pendingVideoIdRef.current || activeVideoId;
              const loadedUrl = event.target.getVideoUrl?.() || "";
              if (!loadedUrl.includes(vidToLoad)) {
                event.target.loadVideoById({ videoId: vidToLoad });
              } else {
                event.target.playVideo?.();
              }
              const dur = event.target.getDuration?.() || 0;
              reportYouTubeState({
                isBuffering: false,
                duration: dur,
              });
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              const dur = event.target.getDuration?.() || 0;
              const cur = event.target.getCurrentTime?.() || 0;

              if (state === YT.PlayerState.PLAYING) {
                reportYouTubeState({
                  isPlaying: true,
                  isBuffering: false,
                  error: "",
                  currentTime: cur,
                  duration: dur,
                });
              } else if (state === YT.PlayerState.PAUSED) {
                reportYouTubeState({
                  isPlaying: false,
                  isBuffering: false,
                  currentTime: cur,
                  duration: dur,
                });
              } else if (state === YT.PlayerState.BUFFERING) {
                reportYouTubeState({
                  isBuffering: true,
                  currentTime: cur,
                  duration: dur,
                });
              } else if (state === YT.PlayerState.ENDED) {
                reportYouTubeState({
                  isPlaying: false,
                  isBuffering: false,
                  currentTime: dur,
                  duration: dur,
                });
                handleYouTubeEnded();
              }
            },
            onError: (event) => {
              if (cancelled) return;
              const message =
                YOUTUBE_ERROR_MESSAGES[event.data] ||
                "Unable to play this YouTube video.";
              reportYouTubeState({
                isPlaying: false,
                isBuffering: false,
                error: message,
              });
              if (activeVideoId) {
                catalogApi.verifyYouTubeVideo(activeVideoId).catch(() => {});
              }
            },
          },
        });
      } catch (err) {
        if (!cancelled) {
          reportYouTubeState({
            isPlaying: false,
            isBuffering: false,
            error: err?.message || "Failed to initialize YouTube player.",
          });
        }
      }
    };

    initOrLoad();

    return () => {
      cancelled = true;
    };
  }, [
    isYouTubeActive,
    activeVideoId,
    playSequenceId,
    reportYouTubeState,
    handleYouTubeEnded,
  ]);

  // Poll YouTube currentTime / duration smoothly while active
  useEffect(() => {
    if (!isYouTubeActive) return undefined;

    const intervalId = window.setInterval(() => {
      if (!readyRef.current || !ytPlayerRef.current) return;
      const player = ytPlayerRef.current;
      const cur = player.getCurrentTime?.();
      const dur = player.getDuration?.();
      if (Number.isFinite(cur) || Number.isFinite(dur)) {
        reportYouTubeState({
          currentTime: Number.isFinite(cur) ? cur : undefined,
          duration: Number.isFinite(dur) ? dur : undefined,
        });
      }
    }, 500);

    return () => window.clearInterval(intervalId);
  }, [isYouTubeActive, reportYouTubeState]);

  if (!isYouTubeActive) {
    return null;
  }

  return (
    <aside
      aria-label="YouTube official movie song player"
      className="fixed bottom-28 md:bottom-24 right-3 sm:right-5 z-30 bg-gray-900/95 border border-gray-700 rounded-xl shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-800/90 border-b border-gray-700 text-xs text-gray-200 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold uppercase tracking-wide flex-shrink-0">
            YouTube
          </span>
          <span className="truncate font-medium">{currentSong.title}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Compact player" : "Expand player"}
            aria-label={expanded ? "Compact YouTube player" : "Expand YouTube player"}
            className="p-1 text-gray-300 hover:text-[#ffd700] transition-colors"
          >
            {expanded ? <FiMinimize2 size={14} /> : <FiMaximize2 size={14} />}
          </button>
          <button
            type="button"
            onClick={stopPlayback}
            title="Close YouTube player"
            aria-label="Close YouTube player"
            className="p-1 text-gray-300 hover:text-red-400 transition-colors"
          >
            <FiX size={15} />
          </button>
        </div>
      </div>

      {/* Maintain at least 200px height & width to comply with YouTube IFrame terms */}
      <div
        ref={containerHostRef}
        className={`bg-black transition-all ${
          expanded
            ? "w-[360px] sm:w-[460px] max-w-[calc(100vw-1.5rem)] h-[220px] sm:h-[260px]"
            : "w-[356px] max-w-[calc(100vw-1.5rem)] h-[202px]"
        }`}
      />

      {playbackError && (
        <div className="px-3 py-2 bg-red-950/90 border-t border-red-800 flex items-center justify-between gap-2 text-xs text-red-200">
          <span className="truncate">{playbackError}</span>
          <button
            type="button"
            onClick={playNext}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-800 hover:bg-red-700 text-white font-medium flex-shrink-0"
          >
            <span>Skip</span>
            <FiSkipForward size={12} />
          </button>
        </div>
      )}

      <div className="px-3 py-1 bg-gray-900 border-t border-gray-800 flex items-center justify-between text-[11px] text-gray-400 gap-2">
        <span className="truncate">
          {currentSong.channelTitle || currentSong.artistName}
        </span>
        <a
          href={
            currentSong.externalReference ||
            currentSong.songSrc ||
            `https://www.youtube.com/watch?v=${activeVideoId}`
          }
          target="_blank"
          rel="noreferrer"
          className="text-red-400 hover:underline flex-shrink-0"
        >
          Watch on YouTube
        </a>
      </div>
    </aside>
  );
};

export default YouTubePlayer;
