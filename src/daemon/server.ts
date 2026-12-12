import {
  type Album,
  AlbumDataSchema,
  type Artist,
  ArtistDataSchema,
  type Axis,
  AxisSchema,
  type PlaybackRequest,
  type Song,
  SongDataSchema,
  SongSchema,
  type Status,
} from "../core/library";

import {
  addAxis,
  addSong,
  editAlbum,
  editArtist,
  editAxis,
  editSong,
  getAlbums,
  getArtists,
  getAxes,
  getSong,
  getSongs,
  removeAlbum,
  removeArtist,
  removeAxis,
  removeSong,
  validateSong,
} from "./library";

import {
  getStatus,
  pause,
  playLast,
  playNext,
  playReplace,
  resume,
  skip,
  songsFromEntity,
  stop,
} from "./player";

import type { Result } from "onectl";
import z from "zod";
import { type Config, ConfigSchema, PORT } from "../core/config";
import { getConfig, getConfigKey, setConfig, setConfigKey } from "./config";

// Cache
type Cache<T> = { valid: false } | { valid: true; value: T; full: boolean };
let songsCache: Cache<Record<string, Song>> = { valid: false };
let albumsCache: Cache<Album[]> = { valid: false };
let artistsCache: Cache<Artist[]> = { valid: false };
let axisCache: Cache<Axis[]> = { valid: false };
let configCache: Cache<Record<string, unknown>> = { valid: false };

export function serve(): void {
  const server = Bun.serve({
    port: PORT,
    error: (e) => Response.json({ error: String(e) }, { status: 500 }),
    routes: {
      "/": {
        GET: () => new Response("bgmd: All systems nominal"),
      },
      "/playback": {
        GET: async () => Response.json(getStatus(), { status: 200 }),

        POST: async (request) => {
          const playbackRequest = (await request.json()) as PlaybackRequest;

          if (playbackRequest.method == "skip") {
            const status = skip();
            return Response.json(status, { status: 200 });
          }

          if (playbackRequest.method == "pause") {
            const status = pause();
            return Response.json(status, { status: 200 });
          }

          if (playbackRequest.method == "resume") {
            const status = resume();
            return Response.json(status, { status: 200 });
          }

          const songs = songsFromEntity(playbackRequest.entity);
          let playResult: Result<Status>;

          switch (playbackRequest.method) {
            case "replace":
              playResult = playReplace(songs);
              break;
            case "next":
              playResult = playNext(songs);
              break;
            case "last":
              playResult = playLast(songs);
              break;
          }

          if (!playResult.success) {
            return Response.json({ error: playResult.error }, { status: 500 });
          }

          return Response.json(playResult.value, { status: 200 });
        },

        DELETE: async () => {
          const status = stop();
          return Response.json(status, { status: 200 });
        },
      },
      "/library/songs": {
        GET: async () => {
          if (!songsCache.valid || !songsCache.full) {
            const result = await getSongs();

            if (!result.success) {
              return Response.json({ error: result.error }, { status: 500 });
            }

            songsCache = { valid: true, value: {}, full: true };

            for (const song of result.value) {
              songsCache.value[song.id] = song;
            }
          }

          return Response.json(Object.values(songsCache.value), { status: 200 });
        },

        POST: async (request) => {
          // Validate song
          const body = (await request.json()) as Record<string, any>;
          const dataResult = SongDataSchema.safeParse(body.data);

          if (!dataResult.success) {
            return Response.json(
              { error: "Invalid song", issues: z.prettifyError(dataResult.error!) },
              { status: 400 },
            );
          }

          const data = dataResult.data;

          // Add song
          const addResult = await addSong(data, body.explicitTrackNumber);

          if (!addResult.success) {
            return Response.json({ error: addResult.error }, { status: 500 });
          }

          if (songsCache.valid) {
            songsCache.value[addResult.value.id] = addResult.value;
          }

          albumsCache = { valid: false };
          artistsCache = { valid: false };
          return Response.json(addResult.value, { status: 201 });
        },

        PUT: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const songResult = SongSchema.safeParse(body);

          if (!songResult.success) {
            return Response.json(
              { error: "Invalid song", issues: z.prettifyError(songResult.error!) },
              { status: 400 },
            );
          }

          const song = songResult.data;

          // Update song
          const editResult = await editSong(song);

          if (!editResult.success) {
            return Response.json({ error: editResult.error }, { status: 500 });
          }

          if (songsCache.valid) {
            songsCache.value[song.id] = song;
          }

          albumsCache = { valid: false };
          artistsCache = { valid: false };
          return Response.json(editResult.value, { status: 200 });
        },
      },
      "/library/songs/:id": {
        GET: async (request) => {
          const id = request.params.id;

          if (songsCache.valid && id in songsCache.value) {
            return Response.json(songsCache.value[id], { status: 200 });
          }

          const result = await getSong(id);

          if (!result.success) {
            return Response.json({ error: result.error }, { status: 500 });
          }

          if (songsCache.valid) {
            songsCache.value[id] = result.value;
          } else {
            songsCache = { valid: true, value: { id: result.value }, full: false };
          }

          return Response.json(result.value, { status: 200 });
        },

        DELETE: async (request) => {
          const id = request.params.id;
          const result = await removeSong(id);

          if (!result.success) {
            return Response.json({ error: result.error }, { status: 500 });
          }

          if (songsCache.valid) {
            delete songsCache.value[id];
          }

          albumsCache = { valid: false };
          artistsCache = { valid: false };
          return Response.json(result.value, { status: 200 });
        },
      },
      "/library/songs/validate": {
        POST: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const dataResult = SongDataSchema.safeParse(body);

          if (!dataResult.success) {
            return Response.json(
              { error: "Invalid song", issues: z.prettifyError(dataResult.error!) },
              { status: 400 },
            );
          }

          const data = dataResult.data;

          // Validate track number
          const validateResult = await validateSong(data);

          if (!validateResult.success) {
            return Response.json({ error: validateResult.error }, { status: 500 });
          }

          return Response.json(validateResult.value, { status: 200 });
        },
      },
      "/library/albums": {
        GET: async () => {
          if (!albumsCache.valid || !albumsCache.full) {
            const result = await getAlbums();

            if (!result.success) {
              return Response.json({ error: result.error }, { status: 500 });
            }

            albumsCache = { valid: true, value: result.value, full: true };
          }

          return Response.json(albumsCache.value, { status: 200 });
        },

        PUT: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const oldDataResult = AlbumDataSchema.safeParse(body.oldData);
          const newDataResult = AlbumDataSchema.safeParse(body.newData);

          if (!oldDataResult.success) {
            return Response.json(
              { error: "Invalid album", issues: z.prettifyError(oldDataResult.error!) },
              { status: 400 },
            );
          }

          if (!newDataResult.success) {
            return Response.json(
              { error: "Invalid album", issues: z.prettifyError(newDataResult.error!) },
              { status: 400 },
            );
          }

          // Update album
          const editResult = await editAlbum(oldDataResult.data, newDataResult.data);

          if (!editResult.success) {
            return Response.json({ error: editResult.error }, { status: 500 });
          }

          songsCache = { valid: false };
          albumsCache = { valid: false };
          artistsCache = { valid: false };
          return Response.json(editResult.value, { status: 200 });
        },

        DELETE: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const dataResult = AlbumDataSchema.safeParse(body);

          if (!dataResult.success) {
            return Response.json(
              { error: "Invalid album", issues: z.prettifyError(dataResult.error!) },
              { status: 400 },
            );
          }

          // Delete album
          const deleteResult = await removeAlbum(dataResult.data);

          if (!deleteResult.success) {
            return Response.json({ error: deleteResult.error }, { status: 500 });
          }

          songsCache = { valid: false };
          albumsCache = { valid: false };
          artistsCache = { valid: false };
          return Response.json(deleteResult.value, { status: 200 });
        },
      },
      "/library/artists": {
        GET: async () => {
          if (!artistsCache.valid || !artistsCache.full) {
            const result = await getArtists();

            if (!result.success) {
              return Response.json({ error: result.error }, { status: 500 });
            }

            artistsCache = { valid: true, value: result.value, full: true };
          }

          return Response.json(artistsCache.value, { status: 200 });
        },

        PUT: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const oldDataResult = ArtistDataSchema.safeParse(body.oldData);
          const newDataResult = ArtistDataSchema.safeParse(body.newData);

          if (!oldDataResult.success) {
            return Response.json(
              { error: "Invalid artist", issues: z.prettifyError(oldDataResult.error!) },
              { status: 400 },
            );
          }

          if (!newDataResult.success) {
            return Response.json(
              { error: "Invalid artist", issues: z.prettifyError(newDataResult.error!) },
              { status: 400 },
            );
          }

          // Update artist
          const editResult = await editArtist(oldDataResult.data, newDataResult.data);

          if (!editResult.success) {
            return Response.json({ error: editResult.error }, { status: 500 });
          }

          songsCache = { valid: false };
          albumsCache = { valid: false };
          artistsCache = { valid: false };
          return Response.json(editResult.value, { status: 200 });
        },

        DELETE: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const dataResult = ArtistDataSchema.safeParse(body);

          if (!dataResult.success) {
            return Response.json(
              { error: "Invalid artist", issues: z.prettifyError(dataResult.error!) },
              { status: 400 },
            );
          }

          // Delete artist
          const deleteResult = await removeArtist(dataResult.data);

          if (!deleteResult.success) {
            return Response.json({ error: deleteResult.error }, { status: 500 });
          }

          songsCache = { valid: false };
          albumsCache = { valid: false };
          artistsCache = { valid: false };
          return Response.json(deleteResult.value, { status: 200 });
        },
      },
      "/axis": {
        GET: async () => {
          if (!axisCache.valid || !axisCache.full) {
            const result = await getAxes();

            if (!result.success) {
              return Response.json({ error: result.error }, { status: 500 });
            }

            axisCache = { valid: true, value: result.value, full: true };
          }

          return Response.json(axisCache.value, { status: 200 });
        },

        POST: async (request) => {
          // Validate axis
          const result = AxisSchema.safeParse(await request.json());

          if (!result.success) {
            return Response.json(
              { error: z.prettifyError(result.error!), issues: z.prettifyError(result.error!) },
              { status: 400 },
            );
          }

          const axis = result.data;

          // Add axis
          const addResult = await addAxis(axis);

          if (!addResult.success) {
            return Response.json({ error: addResult.error }, { status: 500 });
          }

          if (axisCache.valid) {
            axisCache.value.push(addResult.value);
          }

          return Response.json(addResult.value, { status: 201 });
        },

        PUT: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const oldAxisResult = AxisSchema.safeParse(body.oldAxis);
          const newAxisResult = AxisSchema.safeParse(body.newAxis);

          if (!oldAxisResult.success) {
            return Response.json(
              { error: "Invalid axis", issues: z.prettifyError(oldAxisResult.error!) },
              { status: 400 },
            );
          }

          if (!newAxisResult.success) {
            return Response.json(
              { error: "Invalid axis", issues: z.prettifyError(newAxisResult.error!) },
              { status: 400 },
            );
          }

          // Update axis
          const editResult = await editAxis(oldAxisResult.data, newAxisResult.data);

          if (!editResult.success) {
            return Response.json({ error: editResult.error }, { status: 500 });
          }

          if (axisCache.valid) {
            const match = axisCache.value.find((e) =>
              e.name == oldAxisResult.data.name
              && e.max == oldAxisResult.data.max
              && e.min == oldAxisResult.data.min
            );

            if (match) {
              match.name = newAxisResult.data.name;
              match.max = newAxisResult.data.max;
              match.min = newAxisResult.data.min;
            }
          }

          return Response.json(editResult.value, { status: 200 });
        },

        DELETE: async (request) => {
          const body = (await request.json()) as Record<string, any>;
          const axisResult = AxisSchema.safeParse(body);

          if (!axisResult.success) {
            return Response.json(
              { error: "Invalid axis", issues: z.prettifyError(axisResult.error!) },
              { status: 400 },
            );
          }

          // Delete axis
          const deleteResult = await removeAxis(axisResult.data);

          if (!deleteResult.success) {
            return Response.json({ error: deleteResult.error }, { status: 500 });
          }

          if (axisCache.valid) {
            const matchIndex = axisCache.value.findIndex((e) =>
              e.name == axisResult.data.name
              && e.max == axisResult.data.max
              && e.min == axisResult.data.min
            );

            if (matchIndex != -1) {
              axisCache.value.splice(matchIndex, 1);
            }
          }

          return Response.json(deleteResult.value, { status: 200 });
        },
      },
      "/config": {
        GET: async () => {
          if (!configCache.valid || !configCache.full) {
            const result = await getConfig();

            if (!result.success) {
              return Response.json({ error: result.error }, { status: 500 });
            }

            configCache = { valid: true, value: result.value, full: true };
          }

          return Response.json(configCache.value, { status: 200 });
        },
      },
      "/config/:key": {
        GET: async (request) => {
          const key = request.params.key;
          const result = await getConfigKey(key);

          if (!result.success) {
            return Response.json({ error: result.error }, { status: 400 });
          }

          if (configCache.valid && !configCache.full) {
            configCache.value[key] = result.value;
          } else if (!configCache.valid) {
            configCache = { valid: true, value: { [key]: result.value }, full: false };
          }

          return Response.json(result.value, { status: 200 });
        },

        PUT: async (request) => {
          const key = request.params.key;
          const value = (await request.json()) as unknown;
          const result = await setConfigKey(key, value);

          if (!result.success) {
            return Response.json({ error: result.error }, { status: 400 });
          }

          configCache = { valid: true, value: result.value, full: true };
          return Response.json(result.value, { status: 200 });
        },
      },
    },
  });

  console.log(`Listening at ${server.url}`);
}
