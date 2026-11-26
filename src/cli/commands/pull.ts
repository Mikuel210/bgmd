import type { Argument, Flag } from "onectl";
import { createSpinner, reserveLines } from "onectl";
import { CONCURRENT_DOWNLOADS } from "../../core/config";
import type { Album, AlbumData, ArtistData, Song, SongData } from "../../core/library";
import { forEachConcurrent } from "../../core/task";
import { get_librarySongs, put_librarySongs } from "../connection";
import { downloadSong } from "../downloader";
import { logTracksResult } from "../formatter";
import { stringifySong } from "../formatter";

export function resolveArtistPull(data: ArtistData): boolean {
  return data.pull ?? true; // TODO: Config
}

export function resolveAlbumPull(album: Album): boolean {
  return album.pull ?? album.songs[0]?.artistPull ?? true;
}

export function resolveSongPull(data: SongData): boolean {
  return data.pull ?? data.albumPull ?? data.artistPull ?? true;
}

export async function pull(args: Argument[], flags: Flag[]): Promise<number> {
  const songsResult = await get_librarySongs();

  if (!songsResult.success) {
    console.error(`Failed to fetch library: ${songsResult.error}`);
    return 1;
  }

  const toPull = songsResult.value.filter((e) => e.youtubeSource && !e.localSource && resolveSongPull(e));

  // Download songs
  reserveLines(Math.min(CONCURRENT_DOWNLOADS, toPull.length));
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
    CONCURRENT_DOWNLOADS,
  );

  logTracksResult(successes, failures, 0);
  return 0;
}
