import type {
  Album,
  AlbumData,
  Artist,
  ArtistData,
  Axis,
  PlaybackRequest,
  Song,
  SongData,
  Status,
} from "../core/library";

import { fetchResult, type Result } from "onectl";
import { type Config, PORT } from "../core/config";

const DAEMON_URL = `http://127.0.0.1:${PORT}/`;

// Playback
export async function get_playback(): Promise<Result<Status>> {
  return await fetchResult(DAEMON_URL + "playback");
}

export async function post_playback(request: PlaybackRequest): Promise<Result<Status>> {
  return await fetchResult(DAEMON_URL + "playback", {
    method: "POST",
    body: JSON.stringify(request),
    headers: { "Content-Type": "application/json" },
  });
}

export async function delete_playback(): Promise<Result<Status>> {
  return await fetchResult(DAEMON_URL + "playback", {
    method: "DELETE",
  });
}

// Songs
export async function get_librarySongs(): Promise<Result<Song[]>> {
  return await fetchResult(DAEMON_URL + "library/songs");
}

export async function get_librarySongsId(id: string): Promise<Result<Song>> {
  return await fetchResult(DAEMON_URL + `library/songs/${id}`);
}

export async function post_librarySongs(
  data: SongData,
  explicitTrackNumber: boolean,
): Promise<Result<Song>> {
  return await fetchResult(DAEMON_URL + "library/songs", {
    method: "POST",
    body: JSON.stringify({ data, explicitTrackNumber }),
    headers: { "Content-Type": "application/json" },
  });
}

export async function put_librarySongs(song: Song): Promise<Result<Song>> {
  return await fetchResult(DAEMON_URL + "library/songs", {
    method: "PUT",
    body: JSON.stringify(song),
    headers: { "Content-Type": "application/json" },
  });
}

export async function post_librarySongsValidate(data: SongData): Promise<Result<SongData>> {
  return await fetchResult(DAEMON_URL + "library/songs/validate", {
    method: "POST",
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json" },
  });
}

export async function delete_librarySongsId(id: string): Promise<Result<Song>> {
  return await fetchResult(DAEMON_URL + `library/songs/${id}`, {
    method: "DELETE",
  });
}

// Albums
export async function get_libraryAlbums(): Promise<Result<Album[]>> {
  return await fetchResult(DAEMON_URL + "library/albums");
}

export async function put_libraryAlbums(
  oldData: AlbumData,
  newData: AlbumData,
): Promise<Result<Album>> {
  return await fetchResult(DAEMON_URL + "library/albums", {
    method: "PUT",
    body: JSON.stringify({ oldData, newData }),
    headers: { "Content-type": "application/json" },
  });
}

export async function delete_libraryAlbums(data: AlbumData): Promise<Result<Album>> {
  return await fetchResult(DAEMON_URL + "library/albums", {
    method: "DELETE",
    body: JSON.stringify(data),
    headers: { "Content-type": "application/json" },
  });
}

// Artists
export async function get_libraryArtists(): Promise<Result<Artist[]>> {
  return await fetchResult(DAEMON_URL + "library/artists");
}

export async function put_libraryArtists(
  oldData: ArtistData,
  newData: ArtistData,
): Promise<Result<Artist>> {
  return await fetchResult(DAEMON_URL + "library/artists", {
    method: "PUT",
    body: JSON.stringify({ oldData, newData }),
    headers: { "Content-type": "application/json" },
  });
}

export async function delete_libraryArtists(data: ArtistData): Promise<Result<Artist>> {
  return fetchResult(DAEMON_URL + "library/artists", {
    method: "DELETE",
    body: JSON.stringify(data),
    headers: { "Content-type": "application/json" },
  });
}

// Config
export async function get_config(): Promise<Result<Config>> {
  return await fetchResult(DAEMON_URL + "config");
}

export async function get_configKey(key: string): Promise<Result<unknown>> {
  return await fetchResult(DAEMON_URL + `config/${key}`);
}

export async function put_configKey(key: string, value: unknown): Promise<Result<Config>> {
  return await fetchResult(DAEMON_URL + `config/${key}`, {
    method: "PUT",
    body: JSON.stringify(value),
    headers: { "Content-type": "application/json" },
  });
}

// Axes
export async function get_axis(): Promise<Result<Axis[]>> {
  return await fetchResult(DAEMON_URL + "axis");
}

export async function post_axis(axis: Axis): Promise<Result<Axis>> {
  return await fetchResult(DAEMON_URL + "axis", {
    method: "POST",
    body: JSON.stringify(axis),
    headers: { "Content-Type": "application/json" },
  });
}

export async function put_axis(oldAxis: Axis, newAxis: Axis): Promise<Result<Axis>> {
  return await fetchResult(DAEMON_URL + "axis", {
    method: "PUT",
    body: JSON.stringify({ oldAxis, newAxis }),
    headers: { "Content-Type": "application/json" },
  });
}

export async function delete_axis(axis: Axis): Promise<Result<Axis>> {
  return await fetchResult(DAEMON_URL + "axis", {
    method: "DELETE",
    body: JSON.stringify(axis),
    headers: { "Content-Type": "application/json" },
  });
}
