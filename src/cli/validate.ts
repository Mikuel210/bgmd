import {
  get_libraryAlbums,
  get_libraryArtists,
  get_librarySongs,
  get_librarySongsId,
} from "./connection";

import { statSync } from "node:fs";
import { fuzzySearch, promptOptions, type Result, validatePositiveInteger } from "onectl";
import type { Config } from "../core/config";
import { type Album, type Artist, type Entity, type Song } from "../core/library";
import { stringifyAlbum, stringifyArtist, stringifySong } from "./formatter";

const HTTP_PREFIXES = ["https://www.", "https://", "http://www.", "http://"];
const YOUTUBE_PREFIXES = ["youtube.com/watch?v=", "youtu.be/"];

// General
type EntitySearch = Entity & {
  name: string;
  album: string;
  artist: string;
};

export async function validateEntity(input: string): Promise<Result<Entity>> {
  if (input.length == 8) {
    const songResult = await get_librarySongsId(input);

    if (songResult.success) {
      return {
        success: true,
        value: {
          type: "song",
          value: songResult.value,
        },
      };
    }
  }

  // Fetch all entities
  const artistsResult = await get_libraryArtists();

  if (!artistsResult.success) {
    return {
      success: false,
      error: `Failed to fetch artists: ${artistsResult.error}`,
    };
  }

  // Search for query
  const artists = artistsResult.value;
  const albums = artists.map((e) => e.albums).flat();
  const songs = albums.map((e) => e.songs).flat();

  const entities: EntitySearch[] = [
    songs.map((e): EntitySearch => {
      return {
        type: "song",
        name: e.name,
        album: e.album,
        artist: e.artist,
        value: e,
      };
    }),
    albums.map((e): EntitySearch => {
      return {
        type: "album",
        name: e.name,
        album: e.name,
        artist: e.artist,
        value: e,
      };
    }),
    artists.map((e): EntitySearch => {
      return {
        type: "artist",
        name: e.name,
        album: e.name,
        artist: e.name,
        value: e,
      };
    }),
  ].flat();

  const searchOptions = fuzzySearch(entities, ["name", "album", "artist"], input, 5);

  const matchResult = await promptOptions<EntitySearch>(
    searchOptions,
    input,
    (e) => {
      switch (e.type) {
        case "song":
          return stringifySong(e.value);
        case "album":
          return stringifyAlbum(e.value);
        default:
          return stringifyArtist(e.value);
      }
    },
    "an",
    "item",
  );

  if (!matchResult.success) return matchResult;

  return {
    success: true,
    value: matchResult.value,
  };
}

export async function validateBoolean(input: string): Promise<Result<boolean>> {
  input = input.trim().toLowerCase();

  if (input == "true" || input == "t") {
    return {
      success: true,
      value: true,
    };
  } else if (input == "false" || input == "f") {
    return {
      success: true,
      value: false,
    };
  } else {
    return {
      success: false,
      error: "Value must be true, false or inherit",
    };
  }
}

export async function validateOptionalBoolean(input: string): Promise<Result<boolean | undefined>> {
  input = input.trim().toLowerCase();

  if (input == "true" || input == "t") {
    return {
      success: true,
      value: true,
    };
  } else if (input == "false" || input == "f") {
    return {
      success: true,
      value: false,
    };
  } else if (input == "inherit" || input == "i" || input == "unset" || input == "u") {
    return {
      success: true,
      value: undefined,
    };
  } else {
    return {
      success: false,
      error: "Value must be true, false or inherit",
    };
  }
}

export async function validateDirectory(input: string): Promise<Result<boolean>> {
  return {
    success: true,
    value: statSync(input, { throwIfNoEntry: false })?.isDirectory() ?? false,
  };
}

export async function validateIntegerGte0(input: string): Promise<Result<number>> {
  if (input.trim() === "") {
    return {
      success: false,
      error: "Value can't be empty",
    };
  }

  const number = Number(input);

  if (Number.isNaN(number)) {
    return {
      success: false,
      error: "Value must be a number",
    };
  }

  if (!Number.isInteger(number)) {
    return {
      success: false,
      error: "Value must be an integer",
    };
  }

  if (number < 0) {
    return {
      success: false,
      error: "Value must be greater or equals to 0",
    };
  }

  return {
    success: true,
    value: number,
  };
}

// Songs
export async function validateSong(input: string): Promise<Result<Song>> {
  if (input.length == 8) {
    const songResult = await get_librarySongsId(input);
    if (songResult.success) return songResult;
  }

  // Search for query
  const songsResult = await get_librarySongs();

  if (!songsResult.success) {
    return {
      success: false,
      error: `Failed to fetch library: ${songsResult.error}`,
    };
  }

  const searchOptions = fuzzySearch(songsResult.value, ["name", "album", "artist"], input, 5);
  const matchResult = await promptOptions(searchOptions, input, stringifySong, "a", "song");
  if (!matchResult.success) return matchResult;

  return {
    success: true,
    value: matchResult.value,
  };
}

export async function validateLocalSource(input: string): Promise<Result<string>> {
  const file = Bun.file(input);

  if (await file.exists()) {
    if (file.type.startsWith("audio")) {
      return {
        success: true,
        value: input,
      };
    }

    return {
      success: false,
      error: "Path must be an audio file",
    };
  }

  return {
    success: false,
    error: "Path not found",
  };
}

function cleanYouTubeUrl(input: string): string | null {
  let isYouTubeUrl = false;
  let videoId = input;

  // Remove HTTP and YouTube prefixes
  for (const prefix of HTTP_PREFIXES) {
    if (!videoId.startsWith(prefix)) continue;
    videoId = videoId.slice(prefix.length);
  }

  for (const prefix of YOUTUBE_PREFIXES) {
    if (!videoId.startsWith(prefix)) continue;

    videoId = videoId.slice(prefix.length);
    isYouTubeUrl = true;
  }

  // Remove additional search parameters
  const index1 = videoId.indexOf("?");
  const index2 = videoId.indexOf("&");
  if (index1 != -1) videoId = videoId.substring(0, index1);
  if (index2 != -1) videoId = videoId.substring(0, index2);

  // Return clean URL
  if (videoId != input && isYouTubeUrl) return `https://youtube.com/watch?v=${videoId}`;

  return null;
}

export async function validateYouTubeSource(input: string): Promise<Result<string>> {
  const url = cleanYouTubeUrl(input);

  if (url) {
    return {
      success: true,
      value: url,
    };
  }

  return {
    success: false,
    error: "YouTube video not found",
  };
}

// Albums
export async function validateAlbum(input: string): Promise<Result<Album>> {
  const albumsResult = await get_libraryAlbums();

  if (!albumsResult.success) {
    return {
      success: false,
      error: `Failed to fetch albums: ${albumsResult.error}`,
    };
  }

  // Search for query
  const searchOptions = fuzzySearch(albumsResult.value, ["name", "artist"], input, 5);

  const matchResult = await promptOptions(searchOptions, input, stringifyAlbum, "an", "album");

  if (!matchResult.success) return matchResult;

  return {
    success: true,
    value: matchResult.value,
  };
}

// Artists
export async function validateArtist(input: string): Promise<Result<Artist>> {
  const artistsResult = await get_libraryArtists();

  if (!artistsResult.success) {
    return {
      success: false,
      error: `Failed to fetch artists: ${artistsResult.error}`,
    };
  }

  // Search for query
  const searchOptions = fuzzySearch(artistsResult.value, ["name"], input, 5);

  const matchResult = await promptOptions(searchOptions, input, stringifyArtist, "an", "artist");

  if (!matchResult.success) return matchResult;

  return {
    success: true,
    value: matchResult.value,
  };
}

// Config
const CONFIG_VALIDATORS: Record<keyof Config, (input: string) => Promise<Result<unknown>>> = {
  musicPath: validateDirectory,
  concurrentDownloads: validatePositiveInteger,
  concurrentTasks: validatePositiveInteger,
  defaultPull: validateBoolean,
  statusHistoryItems: validateIntegerGte0,
  statusQueueItems: validateIntegerGte0,
};

let lastConfigKey: keyof Config | undefined;

export async function validateConfigKey(input: string): Promise<Result<string>> {
  lastConfigKey = Object.keys(CONFIG_VALIDATORS).find(e => e.toLowerCase() == input.toLowerCase()) as keyof Config;

  if (lastConfigKey) {
    return {
      success: true,
      value: lastConfigKey,
    };
  }

  return {
    success: false,
    error: "Value must be a valid configuration key",
  };
}

export async function validateConfigValue(input: string): Promise<Result<unknown>> {
  if (lastConfigKey === undefined) {
    return {
      success: false,
      error: "No configuration key found",
    };
  }

  return CONFIG_VALIDATORS[lastConfigKey]!(input);
}
