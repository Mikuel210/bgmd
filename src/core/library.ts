import z from "zod";

// Schemas
export enum SongState {
  Captured = 0,
  Reviewed = 1,
}

export const SongStateSchema = z.enum(SongState);

export const EntityMetadataSchema = z.object({
  pull: z.boolean().optional(),
});

export const SongSchema = EntityMetadataSchema.extend({
  id: z.string(),
  name: z.string(),
  album: z.string(),
  artist: z.string(),
  durationMs: z.number().gte(0).default(0),
  discNumber: z.number().gt(0).default(1),
  trackNumber: z.number().gt(0).default(1),
  youtubeSource: z.string().optional(),
  localSource: z.string().optional(),
  pull: z.boolean().optional(),
  albumPull: z.boolean().optional(),
  artistPull: z.boolean().optional(),
  state: SongStateSchema,
  mood: z.record(z.string(), z.number()),
  tags: z.array(z.string()),
});

export const SongDataSchema = SongSchema.omit({ id: true });

export const AlbumSchema = z.object({
  name: z.string(),
  artist: z.string(),
  pull: z.boolean().optional(),
  songs: z.array(SongSchema),
});

export const AlbumDataSchema = AlbumSchema.omit({ songs: true });

export const ArtistSchema = z.object({
  name: z.string(),
  albums: z.array(AlbumSchema),
  pull: z.boolean().optional(),
});

export const ArtistDataSchema = ArtistSchema.omit({ albums: true });

export const AxisSchema = z.object({
  name: z.string(),
  min: z.int(),
  max: z.int(),
});

export const LibrarySchema = z.object({
  axes: z.array(AxisSchema).default([]),
  songs: z.array(SongSchema).default([]),
});

// Types
export type Song = z.infer<typeof SongSchema>;
export type SongData = z.infer<typeof SongDataSchema>;
export type Album = z.infer<typeof AlbumSchema>;
export type AlbumData = z.infer<typeof AlbumDataSchema>;
export type Artist = z.infer<typeof ArtistSchema>;
export type ArtistData = z.infer<typeof ArtistDataSchema>;
export type Axis = z.infer<typeof AxisSchema>;
export type Library = z.infer<typeof LibrarySchema>;

export type Status = {
  playing: true;
  paused: boolean;
  song: Song;
  history: Song[];
  queue: Song[];
} | {
  playing: false;
  history: Song[];
};

export type Entity =
  | { type: "song"; value: Song }
  | { type: "album"; value: Album }
  | { type: "artist"; value: Artist };

export type PlaybackRequest =
  | { method: "replace"; entity: Entity }
  | { method: "next"; entity: Entity }
  | { method: "last"; entity: Entity }
  | { method: "skip" }
  | { method: "pause" }
  | { method: "resume" };
