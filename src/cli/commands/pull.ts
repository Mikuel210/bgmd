import type { Argument, Flag, Result } from "onectl";
import { createSpinner, forEachConcurrent, reserveLines } from "onectl";
import type { Album, ArtistData, Song, SongData } from "../../core/library";
import { get_config, get_librarySongs, put_librarySongs } from "../connection";
import { downloadSong } from "../downloader";
import { logTracksResult } from "../formatter";
import { stringifySong } from "../formatter";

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
      && !song.localSource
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
