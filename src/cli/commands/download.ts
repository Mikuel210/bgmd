import { existsSync } from "node:fs";
import { rmdir } from "node:fs/promises";
import path from "node:path";
import type { Argument, Flag, Result } from "onectl";
import { createSpinner, forEachConcurrent, reserveLines } from "onectl";
import type { Album, ArtistData, Song, SongData } from "../../core/library";
import { get_config, get_libraryArtists, get_librarySongs, put_librarySongs } from "../connection";
import { downloadSong, sanitize } from "../downloader";
import { logTracksResult } from "../formatter";
import { stringifySong } from "../formatter";

// Pull
let cachedDefaultPull: boolean | undefined;

export async function resolveDefaultPull(): Promise<Result<boolean>> {
  if (cachedDefaultPull === undefined) {
    const configResult = await get_config();
    if (!configResult.success) return configResult;

    cachedDefaultPull = configResult.value.defaultPull;
  }

  return {
    success: true,
    value: cachedDefaultPull,
  };
}

export async function resolveArtistPull(data: ArtistData): Promise<Result<boolean>> {
  const result = await resolveDefaultPull();
  if (!result.success) return result;

  return {
    success: true,
    value: data.pull ?? result.value,
  };
}

export async function resolveAlbumPull(album: Album): Promise<Result<boolean>> {
  const result = await resolveDefaultPull();
  if (!result.success) return result;

  return {
    success: true,
    value: album.pull ?? album.songs[0]?.artistPull ?? result.value,
  };
}

export async function resolveSongPull(data: SongData): Promise<Result<boolean>> {
  const result = await resolveDefaultPull();
  if (!result.success) return result;

  return {
    success: true,
    value: data.pull ?? data.albumPull ?? data.artistPull ?? result.value,
  };
}

export async function pull(args: Argument[], flags: Flag[]): Promise<number> {
  const songsResult = await get_librarySongs();

  if (!songsResult.success) {
    console.error(`Failed to fetch library: ${songsResult.error}`);
    return 1;
  }

  // Get songs to pull
  const configResult = await get_config();

  if (!configResult.success) {
    console.error(configResult.error);
    return 1;
  }

  const concurrentDownloads = configResult.value.concurrentDownloads;
  const defaultPull = configResult.value.defaultPull;

  const toPull = songsResult.value.filter(
    (song) =>
      song.youtubeSource
      && (!song.localSource || !existsSync(song.localSource))
      && (song.pull ?? song.albumPull ?? song.artistPull ?? defaultPull),
  );

  // Download songs
  reserveLines(Math.min(concurrentDownloads, toPull.length));
  let successes = 0;
  let failures = 0;

  await forEachConcurrent(
    toPull,
    async (song, index) => {
      const songString = stringifySong(song, false);
      const spinner = createSpinner(`Downloading song: ${songString}`, index);
      const downloadResult = await downloadSong(song);

      if (!downloadResult.success) {
        spinner.fail(`${downloadResult.error}: ${songString}`);
        failures++;
        return;
      }

      // Update source
      const path = downloadResult.value as string;
      const newSong: Song = { ...song, localSource: path };
      const editResult = await put_librarySongs(newSong);

      if (!editResult.success) {
        spinner.fail(`Failed to edit song: ${editResult.error}`);
        failures++;
        return;
      }

      spinner.succeed(`Song downloaded: ${songString}`);
      successes++;
    },
    concurrentDownloads,
  );

  logTracksResult(successes, failures, 0);
  return 0;
}

// Purge
async function removeSong(song: Song): Promise<Result> {
  if (song.localSource === undefined) {
    return {
      success: false,
      error: "Song must have a local source",
    };
  }

  const file = Bun.file(song.localSource);

  try {
    await file.delete();

    return {
      success: true,
      value: undefined,
    };
  } catch {
    return {
      success: false,
      error: "Failed to remove file",
    };
  }
}

export async function purge(args: Argument[], flags: Flag[]): Promise<number> {
  const artistsResult = await get_libraryArtists();

  if (!artistsResult.success) {
    console.error(`Failed to fetch library: ${artistsResult.error}`);
    return 1;
  }

  // Get songs to purge
  const configResult = await get_config();

  if (!configResult.success) {
    console.error(configResult.error);
    return 1;
  }

  const concurrentTasks = configResult.value.concurrentTasks;
  const defaultPull = configResult.value.defaultPull;
  const albums = artistsResult.value.flatMap(e => e.albums);
  const songs = albums.flatMap(e => e.songs);

  const toPurge = songs.filter(
    (song) =>
      song.localSource
      && !(song.pull ?? song.albumPull ?? song.artistPull ?? defaultPull),
  );

  // Remove songs
  reserveLines(Math.min(concurrentTasks, toPurge.length));
  let successes = 0;
  let failures = 0;

  await forEachConcurrent(
    toPurge,
    async (song, index) => {
      const songString = stringifySong(song, false);
      const spinner = createSpinner(`Removing song: ${songString}`, index);
      const removeResult = await removeSong(song);

      if (!removeResult.success) {
        spinner.fail(`${removeResult.error}: ${songString}`);
        failures++;
        return;
      }

      // Update source
      const newSong: Song = { ...song, localSource: undefined };
      const editResult = await put_librarySongs(newSong);

      if (!editResult.success) {
        spinner.fail(`Failed to edit song: ${editResult.error}`);
        failures++;
        return;
      }

      spinner.succeed(`Song removed: ${songString}`);
      successes++;
    },
    concurrentTasks,
  );

  // Remove empty directories
  const albumCandidates = albums.filter(e => e.songs.some(s => toPurge.includes(s)));
  const artistCandidates = artistsResult.value.filter(e => e.albums.some(a => albumCandidates.includes(a)));

  for (const album of albumCandidates) {
    const albumPath = path.join(
      configResult.value.musicPath,
      sanitize(album.artist),
      sanitize(album.name),
    );

    try {
      await rmdir(albumPath);
    } catch {}
  }

  for (const artist of artistCandidates) {
    const artistPath = path.join(
      configResult.value.musicPath,
      sanitize(artist.name),
    );

    try {
      await rmdir(artistPath);
    } catch {}
  }

  logTracksResult(successes, failures, 0);
  return 0;
}
