import {
  delete_librarySongsId,
  get_librarySongs,
  post_librarySongs,
  put_librarySongs,
} from "../connection";

import type { Argument, Flag } from "onectl";
import { logObject } from "onectl";
import { type Song, type SongData, SongState } from "../../core/library";
import { formatMs, formatPull, stringifySong } from "../formatter";
import { resolveSongPull } from "./download";

export async function songList(args: Argument[], flags: Flag[]): Promise<number> {
  const result = await get_librarySongs();

  if (!result.success) {
    console.error(`Failed to fetch library: ${result.error}`);
    return 1;
  }

  for (const song of result.value) console.log(stringifySong(song));

  return 0;
}

export async function songAdd(args: Argument[], flags: Flag[]): Promise<number> {
  const name = args[0]!.value as string;
  const album = args[1]!.value as string;
  const artist = args[2]!.value as string;
  const duration = args[3]!.value as number;

  let data: SongData = {
    name: name,
    album: album,
    artist: artist,
    discNumber: 1,
    trackNumber: 1,
    durationMs: duration,
    state: SongState.Captured,
    mood: {},
    tags: [],
  };

  for (const flag of flags) {
    switch (flag.longName) {
      case "disc-number":
        data.discNumber = flag.value as number;
        break;
      case "track-number":
        data.trackNumber = flag.value as number;
        break;
      case "pull":
        data.pull = flag.value as boolean | undefined;
        break;
      case "youtube-source":
        data.youtubeSource = flag.value as string;
        break;
      case "local-source":
        data.localSource = flag.value as string;
        break;
    }
  }

  const addResult = await post_librarySongs(
    data,
    flags.some((e) => e.longName == "track-number"),
  );

  if (!addResult.success) {
    console.error(addResult.error);
    return 1;
  }

  console.log(`Song added: ${stringifySong(addResult.value)}`);
  return 0;
}

export async function songShow(args: Argument[], flags: Flag[]): Promise<number> {
  const song = args[0]!.value as Song;
  const pullResult = await resolveSongPull(song);

  if (!pullResult.success) {
    console.error(pullResult.error);
    return 1;
  }

  logObject({
    id: song.id,
    name: song.name,
    artist: song.artist,
    duration: formatMs(song.durationMs),
    "disc number": song.discNumber,
    "track number": song.trackNumber,
    "pull": formatPull(song.pull, pullResult.value),
    "youtube source": song.youtubeSource ?? "(not set)",
    "local source": song.localSource ?? "(not set)",
  });

  return 0;
}

export async function songEdit(args: Argument[], flags: Flag[]): Promise<number> {
  let song = args[0]!.value as Song;
  let changesMade = false;

  for (const flag of flags) {
    switch (flag.longName) {
      case "name":
        song.name = flag.value as string;
        break;
      case "album":
        song.album = flag.value as string;
        break;
      case "artist":
        song.artist = flag.value as string;
        break;
      case "duration":
        song.durationMs = flag.value as number;
        break;
      case "disc-number":
        song.discNumber = flag.value as number;
        break;
      case "track-number":
        song.trackNumber = flag.value as number;
        break;
      case "pull":
        song.pull = flag.value as boolean | undefined;
        break;
      case "youtube-source":
        song.youtubeSource = flag.value as string;
        break;
      case "local-source":
        song.localSource = flag.value as string;
        break;
    }

    changesMade = true;
  }

  // Edit song
  if (!changesMade) {
    console.log("No changes made");
    return 0;
  }

  const result = await put_librarySongs(song);

  if (!result.success) {
    console.error(result.error);
    return 1;
  }

  console.log(`Song updated: ${stringifySong(song)}`);
  return 0;
}

export async function songRemove(args: Argument[], flags: Flag[]): Promise<number> {
  const song = args[0]!.value as Song;
  const deleteResult = await delete_librarySongsId(song.id);

  if (!deleteResult.success) {
    console.error(`Failed to remove song: ${deleteResult.error}`);
    return 1;
  }

  console.log(`Song removed: ${stringifySong(deleteResult.value)}`);
  return 0;
}
