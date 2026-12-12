import { styleText } from "node:util";
import type { Argument, Flag } from "onectl";
import { logObject } from "onectl";
import type { Album, AlbumData } from "../../core/library";
import { delete_libraryAlbums, get_libraryAlbums, put_libraryAlbums } from "../connection";
import { DARK_GREY, formatPull, stringifyAlbum } from "../formatter";
import { resolveAlbumPull } from "./download";

export async function albumList(args: Argument[], flags: Flag[]): Promise<number> {
  const result = await get_libraryAlbums();

  if (!result.success) {
    console.error(`Failed to list albums: ${result.error}`);
    return 1;
  }

  for (const album of result.value) console.log(stringifyAlbum(album));

  return 0;
}

export async function albumShow(args: Argument[], flags: Flag[]): Promise<number> {
  const album = args[0]!.value as Album;
  const pullResult = await resolveAlbumPull(album);

  if (!pullResult.success) {
    console.error(pullResult.error);
    return 1;
  }

  logObject({
    name: album.name,
    artist: album.artist,
    tracks: album.songs.length,
    pull: formatPull(album.pull, pullResult.value),
  });

  console.log("\nTracks:");

  for (const song of album.songs) {
    console.log(`  ${song.trackNumber}. ${song.name} ${styleText(DARK_GREY, `[${song.id}]`)}`);
  }

  return 0;
}

export async function albumEdit(args: Argument[], flags: Flag[]): Promise<number> {
  const album = args[0]!.value as Album;
  let changesMade = false;

  const oldData: AlbumData = { name: album.name, artist: album.artist };
  const newData: AlbumData = structuredClone(oldData);

  for (const flag of flags) {
    switch (flag.longName) {
      case "name":
        newData.name = flag.value as string;
        break;
      case "artist":
        newData.artist = flag.value as string;
        break;
      case "pull":
        newData.pull = flag.value as boolean | undefined;
        break;
    }

    changesMade = true;
  }

  // Update album
  if (!changesMade) {
    console.log("No changes made");
    return 0;
  }

  const result = await put_libraryAlbums(oldData, newData);

  if (!result.success) {
    console.error(`Failed to edit album: ${result.error}`);
    return 1;
  }

  console.log(`Album updated: ${stringifyAlbum(result.value)}`);
  return 0;
}

export async function albumRemove(args: Argument[], flags: Flag[]): Promise<number> {
  const album = args[0]!.value as Album;
  const result = await delete_libraryAlbums({ name: album.name, artist: album.artist });

  if (!result.success) {
    console.error(`Failed to remove album: ${result.error}`);
    return 1;
  }

  console.log(`Album removed: ${stringifyAlbum(result.value)}`);
  return 1;
}
