import { styleText } from "node:util";
import type { Album, Artist, Axis, Song, Status } from "../core/library";
import { get_config } from "./connection";

export const DARK_TEAL = "#80CBC4";
export const DARK_GREY = "#9E9E9E";
export const LIGHT_GREY = "#BDBDBD";

export async function logStatus(status: Status, showHistoryQueue: boolean = true): Promise<number> {
  // Get config
  const configResult = await get_config();

  if (!configResult.success) {
    console.error(configResult.error);
    return 1;
  }

  const statusHistoryItems = configResult.value.statusHistoryItems;
  const statusQueueItems = configResult.value.statusQueueItems;

  // History
  if (status.history.length != 0 && showHistoryQueue) {
    console.log("History:");

    const items = Math.min(status.history.length, statusHistoryItems);
    if (status.history.length > statusHistoryItems) console.log("  (...)");

    for (let i = 0; i < items; i++) {
      const song = status.history[status.history.length - items + i]!;
      const number = (items - i).toString().padStart(items.toString().length);
      console.log(`  [${number}] ${song.trackNumber}. ${stringifySong(song)}`);
    }

    console.log();
  }

  // Current song
  if (!status.playing) {
    console.log("Nothing playing");
    return 0;
  }

  console.log(`${status.paused ? "Paused" : "Now playing"}: ${stringifySong(status.song)}`);

  // Queue
  if (status.queue.length == 0 || !showHistoryQueue) return 0;
  const items = Math.min(status.queue.length, statusQueueItems);

  console.log("\nQueue:");

  for (let i = 0; i < items; i++) {
    const song = status.queue[i]!;
    const number = (i + 1).toString().padStart(items.toString().length);
    console.log(`  [${number}] ${song.trackNumber}. ${stringifySong(song)}`);
  }

  if (status.queue.length > statusQueueItems) console.log("  (...)");
  return 0;
}

export function logTracksResult(successes: number, failures: number, warnings: number) {
  const total = successes + failures + warnings;
  let success = successes > 0 ? styleText("green", `✔ ${successes}`) : `✔ ${successes}`;
  let failure = failures > 0 ? styleText("red", `✖ ${failures}`) : `✖ ${failures}`;
  let warning = warnings > 0 ? styleText("yellow", `⚠ ${warnings}`) : `⚠ ${warnings}`;

  console.log(`\n${total} track${total == 1 ? "" : "s"} | ${success} | ${failure} | ${warning}`);
}

export function stringifySong(song: Song, colors: boolean = true): string {
  const id = colors ? styleText(DARK_GREY, `[${song.id}]`) : `[${song.id}]`;
  const album = colors ? styleText(LIGHT_GREY, `(${song.album})`) : `(${song.album})`;
  return `${id} ${song.artist} - ${song.name} ${album}`;
}

export function stringifyAlbum(album: Album): string {
  const tracks = `${album.songs.length} track${album.songs.length == 1 ? "" : "s"}`;
  return `${album.artist} - ${album.name} ${styleText(DARK_GREY, `(${tracks})`)}`;
}

export function stringifyArtist(artist: Artist): string {
  const albums = `${artist.albums.length} album${artist.albums.length == 1 ? "" : "s"}`;
  return `${artist.name} ${styleText(DARK_GREY, `(${albums})`)}`;
}

export function stringifyAxis(axis: Axis): string {
  return `${axis.name} (${axis.min} - ${axis.max})`;
}

export function formatPull(pull: boolean | undefined, resolved: boolean): string {
  if (pull === true)
    return "true";
  else if (pull === false)
    return "false";
  else
    return `inherit (${resolved ? "true" : "false"})`;
}

export function formatMs(input: number): string {
  const seconds = Math.floor((input / 1000) % 60);
  const minutes = Math.floor((input / 1000 / 60) % 60);
  const hours = Math.floor(input / 1000 / 60 / 60);

  return (
    (hours > 0 ? String(hours).padStart(2, "0") + ":" : "")
    + `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
  );
}
