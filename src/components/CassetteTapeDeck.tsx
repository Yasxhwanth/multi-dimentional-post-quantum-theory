import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Volume2,
  VolumeX,
  Search,
  ChevronDown,
  Loader2,
  Disc3,
  Flame,
  Sun,
  Radio,
  Maximize2,
  Shuffle,
} from 'lucide-react';
import { soundFX } from '../services/soundEffects';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface DiscTrack {
  id: number;
  title: string;
  artist: string;
  accent: string;
  station: 'gta6' | 'hits';
  previewUrl?: string;
  artworkUrl?: string;
}

const POPULAR_DISC_TRACKS: DiscTrack[] = [
  // Top Hits: Drake, Don Toliver, Tame Impala, PND, Malcolm Todd & More
  { id: 6814098030, title: 'NOKIA', artist: 'Drake', accent: '#FFE600', station: 'hits' },
  { id: 1752794297, title: 'BANDIT', artist: 'Don Toliver', accent: '#00F0FF', station: 'hits' },
  { id: 1440838060, title: 'Let It Happen', artist: 'Tame Impala', accent: '#C084FC', station: 'hits' },
  { id: 1782985658, title: 'Chest Pain (I Love)', artist: 'Malcolm Todd', accent: '#FF70A6', station: 'hits' },
  { id: 6803236214, title: 'Come and See Me (feat. Drake)', artist: 'PARTYNEXTDOOR', accent: '#C084FC', station: 'hits' },
  { id: 1440825626, title: 'Love Is a Long Road', artist: 'Tom Petty (GTA 6)', accent: '#FF70A6', station: 'gta6' },
  { id: 535572389, title: 'Hot Together', artist: 'The Pointer Sisters (GTA 6)', accent: '#FFE600', station: 'gta6' },
  { id: 1703837703, title: 'Roommates', artist: 'Malcolm Todd', accent: '#CCFF00', station: 'hits' },
  { id: 6814098338, title: 'SOMEBODY LOVES ME', artist: 'PARTYNEXTDOOR & Drake', accent: '#FFE600', station: 'hits' },
  { id: 6814095449, title: 'Break from Toronto', artist: 'PARTYNEXTDOOR', accent: '#00F0FF', station: 'hits' },
  { id: 6814095701, title: 'Recognize (feat. Drake)', artist: 'PARTYNEXTDOOR', accent: '#FF2A4D', station: 'hits' },
  { id: 1703836740, title: 'Art House', artist: 'Malcolm Todd', accent: '#FB923C', station: 'hits' },
  { id: 1738258386, title: '4Me 4Me', artist: 'Malcolm Todd', accent: '#00F0FF', station: 'hits' },
  { id: 1738257931, title: 'Earrings', artist: 'Malcolm Todd', accent: '#FF70A6', station: 'hits' },
  { id: 1440746126, title: "Marvin's Room", artist: 'Drake', accent: '#FF70A6', station: 'hits' },
  { id: 1502319171, title: 'No Idea', artist: 'Don Toliver', accent: '#CCFF00', station: 'hits' },
  { id: 1497230972, title: 'Borderline', artist: 'Tame Impala', accent: '#FB923C', station: 'hits' },
  { id: 1753900675, title: 'TORE UP', artist: 'Don Toliver', accent: '#FF2A4D', station: 'hits' },
  { id: 1440892167, title: 'Passionfruit', artist: 'Drake', accent: '#FFE600', station: 'hits' },
  { id: 1440838708, title: 'New Person, Same Old Mistakes', artist: 'Tame Impala', accent: '#00F0FF', station: 'hits' },
  { id: 1708274783, title: 'FE!N (feat. Playboi Carti)', artist: 'Travis Scott', accent: '#FF2A4D', station: 'hits' },
  { id: 1499378615, title: 'After Hours', artist: 'The Weeknd', accent: '#FF70A6', station: 'hits' },
  { id: 1781353929, title: 'Not Like Us', artist: 'Kendrick Lamar', accent: '#FFE600', station: 'hits' },
  { id: 1781270323, title: 'luther', artist: 'Kendrick Lamar', accent: '#CCFF00', station: 'hits' },
  { id: 1406109863, title: "God's Plan", artist: 'Drake', accent: '#00F0FF', station: 'hits' },
  { id: 1440841384, title: 'One Dance', artist: 'Drake', accent: '#FB923C', station: 'hits' },
  { id: 1502319159, title: 'Cardigan', artist: 'Don Toliver', accent: '#C084FC', station: 'hits' },
  { id: 1674022541, title: 'Private Landing', artist: 'Don Toliver', accent: '#FF70A6', station: 'hits' },
  { id: 1440838298, title: 'Eventually', artist: 'Tame Impala', accent: '#FFE600', station: 'hits' },
  { id: 1737320968, title: 'Type Shit', artist: 'Future & Metro Boomin', accent: '#FF2A4D', station: 'hits' },
  { id: 1151481750, title: 'goosebumps', artist: 'Travis Scott', accent: '#00F0FF', station: 'hits' },
  { id: 1456179767, title: '90210 (feat. Kacy Hill)', artist: 'Travis Scott', accent: '#CCFF00', station: 'hits' },
  { id: 1658650499, title: 'Snooze', artist: 'SZA', accent: '#FF70A6', station: 'hits' },
  { id: 1146195714, title: 'Pink + White', artist: 'Frank Ocean', accent: '#C084FC', station: 'hits' },
  { id: 251499791, title: '505', artist: 'Arctic Monkeys', accent: '#FFE600', station: 'hits' },

  // Grand Theft Auto VI: The Album (Official Apple Music Album Tracklist) + Trailer & VC Classics
  { id: 6812476962, title: 'Starting From Zero (feat. Michael McDonald)', artist: 'Justice • GTA 6 Album', accent: '#FF70A6', station: 'gta6' },
  { id: 6812477266, title: 'AHH YEA', artist: 'Playboi Carti • GTA 6 Album', accent: '#FF2A4D', station: 'gta6' },
  { id: 6812477268, title: 'RHYNO', artist: 'Travis Scott • GTA 6 Album', accent: '#FFE600', station: 'gta6' },
  { id: 6812477306, title: 'TF?', artist: 'Don Toliver • GTA 6 Album', accent: '#00F0FF', station: 'gta6' },
  { id: 6812477303, title: "Let's Rock", artist: 'Kodak Black & Don Toliver • GTA 6 Album', accent: '#CCFF00', station: 'gta6' },
  { id: 6812477273, title: 'Flower In A Hurricane', artist: 'Justice, SZA & Tame Impala • GTA 6 Album', accent: '#C084FC', station: 'gta6' },
  { id: 6812476964, title: "That's It (feat. Future & Metro Boomin)", artist: 'Yung Lean • GTA 6 Album', accent: '#FB923C', station: 'gta6' },
  { id: 6812477282, title: 'Go Easy', artist: 'Dua Lipa • GTA 6 Album', accent: '#FF70A6', station: 'gta6' },
  { id: 6812477319, title: 'Crazy For You', artist: 'Lana Del Rey • GTA 6 Album', accent: '#C084FC', station: 'gta6' },
  { id: 6812477302, title: 'COUNT UP', artist: 'Gunna • GTA 6 Album', accent: '#FFE600', station: 'gta6' },
  { id: 6812477304, title: 'WAKIN UP FLEX', artist: 'Young Thug • GTA 6 Album', accent: '#CCFF00', station: 'gta6' },
  { id: 6827657351, title: 'Pusher [From GTAVI: Original Score]', artist: 'Justice & Gesaffelstein', accent: '#00F0FF', station: 'gta6' },
  { id: 1444045741, title: 'Everybody Have Fun Tonight', artist: 'Wang Chung (GTA 6)', accent: '#00F0FF', station: 'gta6' },
  { id: 1668905639, title: 'Child Support', artist: 'Zenglen (GTA 6)', accent: '#CCFF00', station: 'gta6' },
  { id: 78975792, title: 'Thunder Island', artist: 'Jay Ferguson (GTA 6)', accent: '#FB923C', station: 'gta6' },
  { id: 1874711522, title: 'I Ran (So Far Away)', artist: 'A Flock of Seagulls (VC)', accent: '#FF70A6', station: 'gta6' },
  { id: 253339456, title: 'Self Control', artist: 'Laura Branigan (VC)', accent: '#C084FC', station: 'gta6' },
  { id: 273750255, title: 'Out of Touch', artist: 'Daryl Hall & John Oates (VC)', accent: '#FFE600', station: 'gta6' },
  { id: 185717604, title: 'Africa', artist: 'Toto (VC)', accent: '#00F0FF', station: 'gta6' },
  { id: 1443124564, title: 'Sunglasses at Night', artist: 'Corey Hart (VC)', accent: '#FF2A4D', station: 'gta6' },
  { id: 1445227844, title: 'Summer Madness', artist: 'Kool & The Gang (VC)', accent: '#CCFF00', station: 'gta6' },
  { id: 1765320242, title: '99 Luftballons', artist: 'Nena (VC)', accent: '#FF70A6', station: 'gta6' },
];

const DOOM_FEATURED_TRACK: DiscTrack = {
  id: 6838484084,
  title: 'The End Of The World',
  artist: 'SIENNA SPIRO (Doomsday)',
  accent: '#00FF66',
  station: 'hits',
};

export const CassetteTapeDeck: React.FC<{ doomMode?: boolean }> = ({ doomMode = false }) => {
  // Starts expanded on initial visit so users immediately notice the playlist, or minimized disc pill after Doom burn
  const [isExpanded, setIsExpanded] = useState<boolean>(() => !doomMode);
  const userInteractedRef = useRef<boolean>(false);
  const [tracks, setTracks] = useState<DiscTrack[]>(() =>
    doomMode ? [DOOM_FEATURED_TRACK, ...shuffleArray(POPULAR_DISC_TRACKS)] : shuffleArray(POPULAR_DISC_TRACKS)
  );
  const [stationFilter, setStationFilter] = useState<'all' | 'gta6' | 'hits'>('all');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [isShuffled, setIsShuffled] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [duration, setDuration] = useState<number>(30);
  const [showPlaylist, setShowPlaylist] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const batchLoadedRef = useRef<boolean>(false);

  const currentTrack = tracks[currentIndex] || tracks[0];

  // Hydrate all curated tracks + the entire 34-track "Grand Theft Auto VI: The Album"
  const ensureTracksHydrated = useCallback(async (): Promise<DiscTrack[]> => {
    if (batchLoadedRef.current && tracks.some((t) => Boolean(t.previewUrl))) {
      return tracks;
    }

    try {
      const ids = [DOOM_FEATURED_TRACK, ...POPULAR_DISC_TRACKS].map((t) => t.id).join(',');
      const [batchRes, gta6AlbumRes] = await Promise.all([
        fetch(`https://itunes.apple.com/lookup?id=${ids}`),
        fetch('https://itunes.apple.com/lookup?id=6812476961&entity=song'),
      ]);

      const byId = new Map<number, { previewUrl?: string; artworkUrl100?: string }>();
      if (batchRes.ok) {
        const data = await batchRes.json();
        for (const r of data.results || []) {
          if (r.trackId && r.previewUrl) {
            byId.set(r.trackId, {
              previewUrl: r.previewUrl,
              artworkUrl100: r.artworkUrl100,
            });
          }
        }
      }

      const extraGtaTracks: DiscTrack[] = [];
      if (gta6AlbumRes.ok) {
        const gtaData = await gta6AlbumRes.json();
        const gtaAccents = ['#FF70A6', '#00F0FF', '#FFE600', '#CCFF00', '#C084FC'];
        for (const r of gtaData.results || []) {
          if (r.wrapperType === 'track' && r.trackId && r.previewUrl) {
            byId.set(r.trackId, {
              previewUrl: r.previewUrl,
              artworkUrl100: r.artworkUrl100,
            });
            extraGtaTracks.push({
              id: r.trackId,
              title: r.trackName,
              artist: `${r.artistName} • GTA 6 Album`,
              accent: gtaAccents[extraGtaTracks.length % gtaAccents.length],
              station: 'gta6',
              previewUrl: r.previewUrl,
              artworkUrl: r.artworkUrl100?.replace('100x100bb', '600x600bb'),
            });
          }
        }
      }

      let updatedList: DiscTrack[] = [];
      setTracks((prev) => {
        const seenIds = new Set(prev.map((t) => t.id));
        const hydratedExisting = prev.map((t) => {
          const match = byId.get(t.id);
          return match
            ? {
                ...t,
                previewUrl: t.previewUrl || match.previewUrl,
                artworkUrl: t.artworkUrl || match.artworkUrl100?.replace('100x100bb', '600x600bb'),
              }
            : t;
        });
        const remainingAlbumTracks = shuffleArray(extraGtaTracks.filter((t) => !seenIds.has(t.id)));
        updatedList = [...hydratedExisting, ...remainingAlbumTracks];
        return updatedList;
      });

      batchLoadedRef.current = true;
      if (updatedList.length > 0) return updatedList;
    } catch (err) {
      console.warn('[DiscPlayer] Failed to hydrate tracks:', err);
    }

    return tracks;
  }, [tracks]);

  const playTrackAtIndex = useCallback(
    async (index: number, overrideList?: DiscTrack[]) => {
      setErrorMsg(null);
      setIsLoadingAudio(true);

      const list = overrideList || (await ensureTracksHydrated());
      const safeIndex = ((index % list.length) + list.length) % list.length;
      const target = list[safeIndex];
      setCurrentIndex(safeIndex);

      let url = target?.previewUrl;
      if (!url && target?.id) {
        try {
          const singleRes = await fetch(`https://itunes.apple.com/lookup?id=${target.id}`);
          const singleJson = await singleRes.json();
          const item = singleJson.results?.[0];
          if (item?.previewUrl) {
            url = item.previewUrl;
            setTracks((prev) =>
              prev.map((t, i) =>
                i === safeIndex
                  ? {
                      ...t,
                      previewUrl: item.previewUrl,
                      artworkUrl: item.artworkUrl100?.replace('100x100bb', '600x600bb'),
                    }
                  : t
              )
            );
          }
        } catch {
          // ignore
        }
      }

      if (!url) {
        setIsLoadingAudio(false);
        setIsPlaying(false);
        setErrorMsg('Unavailable');
        return;
      }

      const audio = audioRef.current;
      if (!audio) {
        setIsLoadingAudio(false);
        return;
      }

      try {
        window.dispatchEvent(new Event('rnsit-stop-doom-audio'));
        if (audio.src !== url) {
          audio.src = url;
        }
        audio.muted = isMuted;
        audio.loop = isLooping;
        audio.volume = 1;
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        setErrorMsg('Tap ▶ to play');
      } finally {
        setIsLoadingAudio(false);
      }
    },
    [ensureTracksHydrated, isLooping, isMuted]
  );

  useEffect(() => {
    if (isExpanded && !batchLoadedRef.current) {
      ensureTracksHydrated();
      return;
    }
    if (!batchLoadedRef.current) {
      const t = setTimeout(() => {
        ensureTracksHydrated();
      }, 1200);
      return () => clearTimeout(t);
    }
  }, [isExpanded, ensureTracksHydrated]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
      audioRef.current.loop = isLooping;
    }
  }, [isMuted, isLooping]);

  // Auto-peek & retract on initial visit so visitors immediately discover the playlist
  useEffect(() => {
    // If desktop (large screen >= 1120px), leave expanded by default
    if (typeof window !== 'undefined' && window.innerWidth >= 1120) {
      return;
    }

    const timer = setTimeout(() => {
      if (!userInteractedRef.current) {
        setIsExpanded(false);
      }
    }, 2800);

    return () => clearTimeout(timer);
  }, []);

  // Immediately stop/pause disc audio when closing, leaving, or hiding the site/app tab
  useEffect(() => {
    const pausePlayback = (clearMediaSession = false) => {
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.pause();
          if (clearMediaSession) {
            audio.removeAttribute('src');
            audio.load();
          }
        } catch {
          // ignore
        }
      }
      setIsPlaying(false);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        pausePlayback(false);
      }
    };

    const handlePageHide = () => pausePlayback(true);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('freeze', handlePageHide);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('freeze', handlePageHide);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      pausePlayback(true);
    };
  }, []);

  const handleTogglePlay = async () => {
    userInteractedRef.current = true;
    soundFX.playPop();
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (audio.src && currentTrack.previewUrl && audio.src === currentTrack.previewUrl) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        playTrackAtIndex(currentIndex);
      }
    } else {
      playTrackAtIndex(currentIndex);
    }
  };

  const handleSearchTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q || isSearching) return;

    soundFX.playPop();
    setIsSearching(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=6`);
      const data = await res.json();
      const found = (data.results || []).find((r: any) => Boolean(r.previewUrl));
      if (!found) {
        setErrorMsg(`Not found`);
        setIsSearching(false);
        return;
      }

      const customTrack: DiscTrack = {
        id: found.trackId,
        title: found.trackName,
        artist: found.artistName,
        accent: '#00F0FF',
        station: 'hits',
        previewUrl: found.previewUrl,
        artworkUrl: found.artworkUrl100?.replace('100x100bb', '300x300bb'),
      };

      const existingIdx = tracks.findIndex((t) => t.id === customTrack.id);
      if (existingIdx >= 0) {
        await playTrackAtIndex(existingIdx);
      } else {
        const nextList = [customTrack, ...tracks];
        setTracks(nextList);
        setSearchQuery('');
        await playTrackAtIndex(0, nextList);
      }
    } catch {
      setErrorMsg('Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  };

  return (
    <>
      <audio
        ref={audioRef}
        playsInline
        preload="none"
        onTimeUpdate={() => {
          const a = audioRef.current;
          if (!a || !a.duration) return;
          setDuration(a.duration);
          setProgress(a.currentTime / a.duration);
          if (!isLooping && Number.isFinite(a.duration) && a.duration > 5) {
            const remaining = a.duration - a.currentTime;
            a.volume = remaining <= 3.5 ? Math.max(0, Math.pow(remaining / 3.5, 2)) : 1;
          } else {
            a.volume = 1;
          }
        }}
        onEnded={() => {
          if (!isLooping) {
            if (isShuffled && tracks.length > 1) {
              let rand = Math.floor(Math.random() * tracks.length);
              if (rand === currentIndex) rand = (rand + 1) % tracks.length;
              playTrackAtIndex(rand);
            } else {
              playTrackAtIndex(currentIndex + 1);
            }
          }
        }}
        onError={() => {
          setIsPlaying(false);
          setIsLoadingAudio(false);
        }}
      />

      {/* ================================================================ */}
      {/* MINIMIZED FLOATING RAINBOW COMIC WALKMAN POD                     */}
      {/* ================================================================ */}
      {!isExpanded && (
        <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-30 select-none animate-pop-in">
          <div
            className="p-[3px] rounded-2xl border-[3px] border-black shadow-[5px_5px_0px_#000]"
            style={{
              background: doomMode
                ? 'linear-gradient(125deg, #143D23, #00FF66, #7C2D12)'
                : 'linear-gradient(125deg, #00E5FF 0%, #FFE600 35%, #FF1E6E 70%, #A855F7 100%)',
            }}
          >
            <div
              className={`flex items-center gap-2 rounded-[11px] border-2 border-black p-1.5 pr-2.5 ${
                doomMode ? 'bg-[#1D1612] text-white' : 'bg-[#FAF4E4] text-black'
              }`}
            >
              {/* Spinning Mini Vinyl Play/Pause Button */}
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause Track' : 'Play Track'}
                className={`relative w-10 h-10 rounded-full bg-black border-2 border-black flex items-center justify-center cursor-pointer shrink-0 overflow-hidden shadow-[2px_2px_0px_#000] active:scale-95 transition-transform ${
                  isPlaying ? 'ring-2 ring-[#FF1E6E]' : ''
                }`}
              >
                {currentTrack.artworkUrl ? (
                  <img
                    src={currentTrack.artworkUrl}
                    alt={currentTrack.title}
                    className={`w-full h-full object-cover ${isPlaying ? 'animate-tape-spin' : ''}`}
                  />
                ) : (
                  <Disc3 className={`w-5 h-5 ${doomMode ? 'text-[#00FF66]' : 'text-[#FFE600]'} ${isPlaying ? 'animate-tape-spin' : ''}`} />
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                  {isLoadingAudio ? (
                    <Loader2 className={`w-4 h-4 ${doomMode ? 'text-[#00FF66]' : 'text-[#FFE600]'} animate-spin`} />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4 text-white fill-white drop-shadow" />
                  ) : (
                    <Play className={`w-4 h-4 ${doomMode ? 'text-[#00FF66] fill-[#00FF66]' : 'text-[#FFE600] fill-[#FFE600]'} ml-0.5 drop-shadow`} />
                  )}
                </span>
              </button>

              {/* Track Info & Expand Trigger */}
              <button
                type="button"
                onClick={() => {
                  soundFX.playPop();
                  userInteractedRef.current = true;
                  setIsExpanded(true);
                }}
                className="flex items-center gap-2 text-left cursor-pointer min-w-0 max-w-[140px] sm:max-w-[175px]"
                title="Open Comic Walkman & Playlist"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[11px] font-black block truncate leading-tight uppercase ${doomMode ? 'text-white' : 'text-black'}`}>
                      {currentTrack.title}
                    </span>
                    <span
                      className={`shrink-0 px-1 py-0.2 border border-black font-mono font-black text-[7px] uppercase ${
                        isPlaying
                          ? 'bg-[#A3E635] text-black animate-pulse'
                          : doomMode
                            ? 'bg-[#00FF66] text-black'
                            : 'bg-[#00E5FF] text-black'
                      }`}
                    >
                      {isPlaying ? 'LIVE' : 'FM'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`text-[10px] font-mono font-bold block truncate leading-tight ${doomMode ? 'text-[#00FF66]' : 'text-[#FF1E6E]'}`}>
                      {currentTrack.artist}
                    </span>
                    {isPlaying && (
                      <span className="flex items-end gap-0.5 h-2.5 shrink-0">
                        <span className="w-0.5 bg-[#00E5FF] animate-vu-bar h-2.5" />
                        <span className="w-0.5 bg-[#FF1E6E] animate-vu-bar h-2.5" style={{ animationDelay: '120ms' }} />
                        <span className="w-0.5 bg-[#A3E635] animate-vu-bar h-2.5" style={{ animationDelay: '240ms' }} />
                      </span>
                    )}
                  </div>
                </div>
                <span className="w-6 h-6 rounded-lg bg-[#FFE600] border-2 border-black flex items-center justify-center shrink-0 text-black shadow-[1.5px_1.5px_0px_#000]">
                  <Maximize2 className="w-3 h-3" />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* EXPANDED POP-ART COMIC CASSETTE WALKMAN & BOOMBOX DECK           */}
      {/* ================================================================ */}
      {isExpanded && (
        <aside className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-30 w-[calc(100vw-24px)] max-w-[308px] select-none animate-neo-pop">
          {/* Rainbow Prism Collector Case Wrapper */}
          <div
            className="p-[4px] rounded-2xl border-4 border-black shadow-[8px_8px_0px_#000]"
            style={{
              background: doomMode
                ? 'linear-gradient(145deg, #143D23, #00FF66, #7C2D12)'
                : 'linear-gradient(145deg, #00E5FF 0%, #FFE600 32%, #FF1E6E 66%, #A855F7 100%)',
            }}
          >
            <div className={`rounded-xl border-[3px] border-black overflow-hidden ${doomMode ? 'bg-[#1E1612] text-white' : 'bg-[#FAF4E4] text-black comic-speed-rays'}`}>
              {/* Top Boombox Comic Header Bar */}
              <div className={`flex items-center justify-between px-3 py-2 border-b-[3px] border-black ${doomMode ? 'bg-[#143D23] text-[#00FF66]' : 'bg-[#0D0F18] text-white'}`}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-6 h-6 rounded-md bg-[#FFE600] text-black border border-black flex items-center justify-center shrink-0">
                    <Radio className={`w-3.5 h-3.5 ${isPlaying ? 'animate-pulse' : ''}`} />
                  </span>
                  <div className="min-w-0">
                    <span className="comic-font text-sm sm:text-base uppercase tracking-wider truncate block leading-none">
                      RNSIT BOOMBOX
                    </span>
                    <span className="font-mono text-[8px] font-bold text-[#00E5FF] tracking-widest uppercase block leading-none mt-0.5">
                      HI-FI COMIC MIXTAPE
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      userInteractedRef.current = true;
                      setStationFilter('gta6');
                      setShowPlaylist(true);
                      const firstGtaIdx = tracks.findIndex((t) => t.station === 'gta6');
                      if (firstGtaIdx >= 0) {
                        playTrackAtIndex(firstGtaIdx);
                      }
                    }}
                    className="px-2 py-0.5 rounded-md border-2 border-black bg-[#FF1E6E] text-white hover:bg-white hover:text-black font-mono font-black text-[9px] uppercase cursor-pointer transition shadow-[1.5px_1.5px_0px_#000]"
                    title="Play GTA 6 Station"
                  >
                    GTA 6
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      userInteractedRef.current = true;
                      setShowPlaylist((p) => !p);
                    }}
                    className={`px-2 py-0.5 rounded-md border-2 border-black font-mono font-black text-[9px] uppercase cursor-pointer transition shadow-[1.5px_1.5px_0px_#000] ${
                      showPlaylist ? 'bg-[#FFE600] text-black' : 'bg-[#00E5FF] text-black hover:bg-white'
                    }`}
                  >
                    {showPlaylist ? 'TAPE' : `LIST (${tracks.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      userInteractedRef.current = true;
                      setIsExpanded(false);
                    }}
                    title="Minimize Player"
                    className="w-6 h-6 rounded-md bg-white text-black border-2 border-black flex items-center justify-center hover:bg-[#FFE600] cursor-pointer transition"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-3 space-y-2.5">
                {/* RETRO DUAL-SPOOL POP-ART CASSETTE SHELL */}
                {!showPlaylist && (
                  <div className="relative rounded-xl border-[3px] border-black bg-[#FFE600] p-2.5 shadow-[4px_4px_0px_#000] overflow-hidden">
                    {/* Comic Halftone Corner Flare */}
                    <div className="absolute inset-0 comic-benday-corner pointer-events-none opacity-65" />

                    {/* Cassette 4 Corner Screws */}
                    <span className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-white border border-black" />
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-white border border-black" />
                    <span className="absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full bg-white border border-black" />
                    <span className="absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-white border border-black" />

                    {/* Tape Side & Issue Strip */}
                    <div className="relative z-10 flex items-center justify-between px-3 pb-1.5">
                      <span className="px-1.5 py-0.5 bg-black text-[#FFE600] font-mono font-black text-[8px] uppercase tracking-wider">
                        SIDE A • 90 MIN
                      </span>
                      <span
                        className={`px-1.5 py-0.5 border border-black font-mono font-black text-[8px] uppercase ${
                          isPlaying ? 'bg-[#A3E635] text-black' : 'bg-white text-black'
                        }`}
                      >
                        {isPlaying ? 'BUMPING!' : 'STANDBY'}
                      </span>
                    </div>

                    {/* Central Dark Tape Spool Window + Mini Spinning Album Badge */}
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="relative z-10 w-full rounded-lg border-[2.5px] border-black bg-[#0D0F18] px-3 py-3 flex items-center justify-between gap-2 cursor-pointer group active:scale-[0.98] transition-transform"
                      title={isPlaying ? 'Tap tape to Pause' : 'Tap tape to Play'}
                    >
                      {/* Left Tape Reel */}
                      <div className={`w-11 h-11 rounded-full bg-[#FAF4E4] border-2 border-[#00E5FF] flex items-center justify-center shrink-0 ${isPlaying ? 'animate-tape-spin' : ''}`}>
                        <div className="w-4 h-4 rounded-full bg-black border-2 border-dashed border-[#00E5FF]" />
                      </div>

                      {/* Center Spinning Album Art Cover Sticker */}
                      <div className="relative flex-1 flex flex-col items-center justify-center">
                        <div
                          key={currentTrack.id}
                          className={`w-14 h-14 rounded-full border-2 border-white overflow-hidden flex items-center justify-center shadow-[0_0_0_2px_#000] ${
                            isPlaying ? 'animate-tape-spin' : ''
                          }`}
                          style={{ background: currentTrack.accent || '#FF1E6E' }}
                        >
                          {currentTrack.artworkUrl ? (
                            <img
                              src={currentTrack.artworkUrl}
                              alt={currentTrack.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Disc3 className="w-7 h-7 text-black" />
                          )}
                          <div className="absolute w-3 h-3 rounded-full bg-black border border-white" />
                        </div>
                      </div>

                      {/* Right Tape Reel */}
                      <div className={`w-11 h-11 rounded-full bg-[#FAF4E4] border-2 border-[#FF1E6E] flex items-center justify-center shrink-0 ${isPlaying ? 'animate-tape-spin' : ''}`}>
                        <div className="w-4 h-4 rounded-full bg-black border-2 border-dashed border-[#FF1E6E]" />
                      </div>
                    </button>

                    {/* Trapezoid Cassette Bridge Footer */}
                    <div className="relative z-10 mt-1.5 mx-6 h-2.5 bg-white border-2 border-black rounded-t-md flex items-center justify-center gap-3">
                      <span className="w-1.5 h-1.5 rounded-full bg-black" />
                      <span className="w-6 h-1 bg-black/30 rounded-full" />
                      <span className="w-1.5 h-1.5 rounded-full bg-black" />
                    </div>
                  </div>
                )}

                {/* Track Name + Vibrant Rainbow Equalizer Bars */}
                <div className="flex items-center justify-between gap-2 bg-white border-[2.5px] border-black rounded-xl px-2.5 py-2 shadow-[3px_3px_0px_#000]">
                  <div className="min-w-0 flex-1">
                    <div className="font-black text-xs uppercase tracking-tight leading-tight truncate text-black">
                      {currentTrack.title}
                    </div>
                    <div className="font-mono font-black text-[10px] text-[#FF1E6E] truncate">
                      {currentTrack.artist}
                    </div>
                  </div>

                  <div className="flex items-end gap-0.5 h-5 shrink-0">
                    {['#00E5FF', '#FFE600', '#FF1E6E', '#A3E635', '#7C3AED'].map((barColor, i) => (
                      <span
                        key={barColor}
                        style={{ animationDelay: `${i * 95}ms`, backgroundColor: barColor }}
                        className={`w-1.5 rounded-t border border-black ${
                          isPlaying ? 'h-5 animate-vu-bar' : 'h-1.5 opacity-45'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Progress Scrub Readout */}
                <div className="space-y-1">
                  <div className="w-full h-2.5 rounded-full bg-black/15 border-2 border-black overflow-hidden">
                    <div
                      className="h-full w-full origin-left transition-transform duration-150"
                      style={{
                        transform: `scaleX(${Math.max(0.03, progress)})`,
                        background: 'linear-gradient(90deg, #00E5FF, #FF1E6E, #FFE600)',
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[9px] font-mono font-black text-black/65">
                    <span>{formatTime(progress * duration)}</span>
                    {errorMsg && <span className="text-[#FF1E6E] font-black">{errorMsg}</span>}
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                {/* Tactile Boombox Transport Keys */}
                <div className="grid grid-cols-6 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      setIsLooping((p) => !p);
                    }}
                    title={isLooping ? 'Loop On' : 'Auto-Next On'}
                    className={`py-2 rounded-xl border-2 border-black flex items-center justify-center cursor-pointer transition active:translate-y-0.5 shadow-[2px_2px_0px_#000] ${
                      isLooping ? 'bg-[#00E5FF] text-black' : 'bg-white text-black hover:bg-[#FAF4E4]'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      const nextShuffle = !isShuffled;
                      setIsShuffled(nextShuffle);
                      if (nextShuffle && tracks.length > 1) {
                        const activeTrack = tracks[currentIndex];
                        const others = shuffleArray(tracks.filter((_, idx) => idx !== currentIndex));
                        setTracks(activeTrack ? [activeTrack, ...others] : others);
                        setCurrentIndex(0);
                      }
                    }}
                    title={isShuffled ? 'Shuffle On (Tap to turn off)' : 'Shuffle Off (Tap to shuffle queue)'}
                    className={`py-2 rounded-xl border-2 border-black flex items-center justify-center cursor-pointer transition active:translate-y-0.5 shadow-[2px_2px_0px_#000] ${
                      isShuffled ? 'bg-[#A3E635] text-black' : 'bg-white text-black hover:bg-[#FAF4E4]'
                    }`}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      playTrackAtIndex(currentIndex - 1);
                    }}
                    title="Previous Track"
                    className="py-2 rounded-xl bg-white hover:bg-[#FFE600] text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer transition active:translate-y-0.5"
                  >
                    <SkipBack className="w-3.5 h-3.5 fill-black" />
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    title={isPlaying ? 'Pause' : 'Play'}
                    className="py-2 rounded-xl bg-[#FF1E6E] hover:bg-[#FFE600] text-white hover:text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer transition active:translate-y-0.5"
                  >
                    {isLoadingAudio ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      if (isShuffled && tracks.length > 1) {
                        let rand = Math.floor(Math.random() * tracks.length);
                        if (rand === currentIndex) rand = (rand + 1) % tracks.length;
                        playTrackAtIndex(rand);
                      } else {
                        playTrackAtIndex(currentIndex + 1);
                      }
                    }}
                    title="Next Track"
                    className="py-2 rounded-xl bg-white hover:bg-[#FFE600] text-black border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer transition active:translate-y-0.5"
                  >
                    <SkipForward className="w-3.5 h-3.5 fill-black" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      setIsMuted((m) => !m);
                    }}
                    title={isMuted ? 'Unmute' : 'Mute'}
                    className={`py-2 rounded-xl border-2 border-black shadow-[2px_2px_0px_#000] flex items-center justify-center cursor-pointer transition active:translate-y-0.5 ${
                      isMuted ? 'bg-black text-[#FFE600]' : 'bg-white text-black hover:bg-[#FAF4E4]'
                    }`}
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Song Search, Station Filter & Full Track Playlist */}
                {showPlaylist && (
                  <div className="pt-2 border-t-2 border-black/15 space-y-2 animate-pop-in">
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playPop();
                          setStationFilter('all');
                        }}
                        className={`py-1 rounded-lg border-2 border-black font-mono font-black text-[10px] uppercase cursor-pointer transition ${
                          stationFilter === 'all'
                            ? 'bg-black text-[#FFE600]'
                            : 'bg-white text-black hover:bg-[#FFE600]/40'
                        }`}
                      >
                        ALL ({tracks.length})
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playPop();
                          setStationFilter('gta6');
                        }}
                        className={`py-1 rounded-lg border-2 border-black font-mono font-black text-[10px] uppercase cursor-pointer transition inline-flex items-center justify-center gap-1 ${
                          stationFilter === 'gta6'
                            ? 'bg-[#FF1E6E] text-white'
                            : 'bg-white text-black hover:bg-[#FF1E6E]/20'
                        }`}
                      >
                        <Sun className="w-3 h-3" />
                        <span>GTA 6</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playPop();
                          setStationFilter('hits');
                        }}
                        className={`py-1 rounded-lg border-2 border-black font-mono font-black text-[10px] uppercase cursor-pointer transition inline-flex items-center justify-center gap-1 ${
                          stationFilter === 'hits'
                            ? 'bg-[#00E5FF] text-black'
                            : 'bg-white text-black hover:bg-[#00E5FF]/20'
                        }`}
                      >
                        <Flame className="w-3 h-3" />
                        <span>HITS</span>
                      </button>
                    </div>

                    <form onSubmit={handleSearchTrack} className="flex items-center gap-1">
                      <div className="relative flex-1">
                        <Search className="w-3 h-3 text-black/50 absolute left-2 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search any song..."
                          className="w-full bg-white border-2 border-black rounded-lg pl-6 pr-2 py-1 text-[11px] font-mono font-bold text-black placeholder:text-black/40 focus:outline-none focus:ring-1 focus:ring-[#00E5FF]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSearching}
                        className="px-2.5 py-1 rounded-lg bg-[#FFE600] text-black font-mono font-black text-[10px] uppercase border-2 border-black shadow-[1.5px_1.5px_0px_#000] cursor-pointer hover:bg-black hover:text-[#FFE600] disabled:opacity-50"
                      >
                        {isSearching ? '...' : 'GO'}
                      </button>
                    </form>

                    <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
                      {tracks
                        .map((t, idx) => ({ t, idx }))
                        .filter(({ t }) => stationFilter === 'all' || t.station === stationFilter)
                        .map(({ t, idx }, displayIdx) => {
                          const active = idx === currentIndex;
                          return (
                            <button
                              key={`${t.id}-${idx}`}
                              type="button"
                              onClick={() => {
                                soundFX.playPop();
                                playTrackAtIndex(idx);
                              }}
                              className={`w-full text-left px-2 py-1.5 rounded-lg border-2 border-black text-[11px] flex items-center justify-between gap-2 cursor-pointer transition ${
                                active
                                  ? 'bg-[#FFE600] text-black font-black shadow-[2px_2px_0px_#000]'
                                  : 'bg-white text-black hover:bg-[#00E5FF]/20 font-bold'
                              }`}
                            >
                              <span className="truncate">
                                {displayIdx + 1}. {t.title} <span className="opacity-70 font-normal">— {t.artist}</span>
                              </span>
                              {active && isPlaying && (
                                <Play className="w-3 h-3 fill-[#FF1E6E] text-[#FF1E6E] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
