import {
  type ITunesAlbum,
  type ITunesArtist,
  type ITunesTrack,
  searchAlbums,
  searchArtists,
  searchTracks,
  tracksFromAlbum,
  tracksFromArtist,
} from "../resolver";

import type { Argument, Flag, Result } from "onectl";
import { createSpinner, forEachConcurrent, promptOptions, reserveLines } from "onectl";
import { type Song, type SongData, SongState } from "../../core/library";
import { type WarningResult, WarningState } from "../../core/task";
import { get_config, post_librarySongs, post_librarySongsValidate } from "../connection";
import { sourceFromTrack } from "../downloader";
import { logTracksResult, stringifySong } from "../formatter";

async function captureTrack(track: ITunesTrack): Promise<WarningResult<Song>> {
  let data: SongData = {
    name: track.name,
    album: track.album.name,
    artist: track.album.artist.name,
    discNumber: track.discNumber,
    trackNumber: track.trackNumber,
    durationMs: track.durationMs,
    state: SongState.Captured,
    mood: {},
    tags: [],
  };

  // Validate result first to check for errors faster
  const validateResult = await post_librarySongsValidate(data);

  if (!validateResult.success) {
    return {
      state: WarningState.Warning,
      message: validateResult.error,
    };
  }

  // Get YouTube source
  const sourceResult = await sourceFromTrack(track);

  if (!sourceResult.success) {
    return {
      state: WarningState.Failure,
      error: sourceResult.error,
    };
  }

  data = { ...data, youtubeSource: sourceResult.value };

  // Add song
  const addResult = await post_librarySongs(data, true);

  if (!addResult.success) {
    if (addResult.error.startsWith("Track number already exists in disc")) {
      return {
        state: WarningState.Warning,
        message: addResult.error,
      };
    }

    return {
      state: WarningState.Failure,
      error: addResult.error,
    };
  }

  return {
    state: WarningState.Success,
    value: addResult.value,
  };
}

async function capture<T extends { name: string }>(
  query: string,
  search: (query: string) => Promise<Result<T[]>>,
  stringify: (entry: T) => string,
  getTracks: (entry: T) => Promise<Result<ITunesTrack[]>>,
  pronoun: string,
  itemName: string,
): Promise<number> {
  const searchResult = await search(query);

  if (!searchResult.success) {
    console.error(searchResult.error);
    return 1;
  }

  // Get chosen option
  const matchResult = await promptOptions(searchResult.value, query, stringify, pronoun, itemName);

  if (!matchResult.success) {
    console.error(matchResult.error);
    return 1;
  }

  // Fetch tracks
  const tracksResult = await getTracks(matchResult.value);

  if (!tracksResult.success) {
    console.error(tracksResult.error);
    return 1;
  }

  const tracks = tracksResult.value;

  // Capture songs
  const configResult = await get_config();

  if (!configResult.success) {
    console.error(configResult.error);
    return 1;
  }

  const concurrentTasks = configResult.value.concurrentTasks;
  reserveLines(Math.min(concurrentTasks, tracks.length));

  let results: WarningResult<Song>[] = [];

  await forEachConcurrent(tracks, async (track, index) => {
    const spinner = createSpinner(`Capturing song: ${track.name}`, index);
    const captureResult = await captureTrack(track);
    results.push(captureResult);

    switch (captureResult.state) {
      case WarningState.Success:
        spinner.succeed(`Song captured: ${stringifySong(captureResult.value, false)}`);
        break;

      case WarningState.Warning:
        spinner.warn(`${captureResult.message}: ${track.name}`);
        break;

      case WarningState.Failure:
        spinner.fail(`${captureResult.error}: ${track.name}`);
        break;
    }
  }, concurrentTasks);

  logTracksResult(
    results.filter((e) => e.state == WarningState.Success).length,
    results.filter((e) => e.state == WarningState.Failure).length,
    results.filter((e) => e.state == WarningState.Warning).length,
  );

  return 0;
}

export async function captureSong(args: Argument[], flags: Flag[]): Promise<number> {
  const query = args[0]!.value as string;

  return await capture<ITunesTrack>(
    query,
    searchTracks,
    (track) => `${track.album.artist.name} - ${track.name} (${track.album.name})`,
    async (track) => {
      return {
        success: true,
        value: [track],
      };
    },
    "a",
    "song",
  );
}

export async function captureAlbum(args: Argument[], flags: Flag[]): Promise<number> {
  const query = args[0]!.value as string;

  return await capture<ITunesAlbum>(
    query,
    searchAlbums,
    (album) => `${album.artist.name} - ${album.name}`,
    tracksFromAlbum,
    "an",
    "album",
  );
}

export async function captureArtist(args: Argument[], flags: Flag[]): Promise<number> {
  const query = args[0]!.value as string;

  return await capture<ITunesArtist>(
    query,
    searchArtists,
    (artist) => artist.name,
    tracksFromArtist,
    "an",
    "artist",
  );
}
