import {
  validateAlbum,
  validateArtist,
  validateAxis,
  validateConfigKey,
  validateConfigValue,
  validateEntity,
  validateLocalSource,
  validateSong,
  validateYouTubeSource,
} from "./validate";

import {
  createCommandFramework,
  validateInteger,
  validateOptionalBoolean,
  validatePositiveInteger,
  validateString,
  validateSwitch,
  validateTimeSpanMs,
} from "onectl";

import { albumEdit, albumList, albumRemove, albumShow } from "./commands/album";
import { artistEdit, artistList, artistRemove, artistShow } from "./commands/artist";
import { captureAlbum, captureArtist, captureSong } from "./commands/capture";
import { configGet, configSet, configStatus } from "./commands/config";
import { pull, purge } from "./commands/download";
import { pause, play, resume, skip, status, stop } from "./commands/general";
import { songAdd, songEdit, songList, songRemove, songShow } from "./commands/song";
import { axisAdd, axisEdit, axisList, axisRemove, axisShow } from "./commands/mood";

const CONTROL_PLAYBACK = "Control playback";
const MANAGE_SONGS = "Manage songs";
const MANAGE_ALBUMS = "Manage albums";
const MANAGE_ARTISTS = "Manage artists";
const MANAGE_DOWNLOADS = "Manage downloads";
const MANAGE_AXES = "Manage axes";
const MANAGE_CONFIG = "Manage configuration";

const cli = createCommandFramework("bgmctl");
const validateSongDuration = (input: string) => validateTimeSpanMs(input, true);
const args = Bun.argv.slice(2);

cli.registerCommand({
  route: [],
  description: "The background music daemon",
  args: [],
  flags: [],
  run: cli.root,
});

// Control playback

cli.registerCommand({
  route: ["status"],
  category: CONTROL_PLAYBACK,
  description: "See the current status of playback",
  args: [],
  flags: [],
  run: status,
});

cli.registerCommand({
  route: ["play"],
  category: CONTROL_PLAYBACK,
  description: "Play a song, album or artist",
  args: [
    {
      name: "query",
      description: "The name or ID of the item to play",
      validate: validateEntity,
      params: true,
    },
  ],
  flags: [
    {
      longName: "next",
      shortName: "n",
      description: "Add the item to the queue next",
      switch: true,
      validate: validateSwitch,
    },
    {
      longName: "last",
      shortName: "l",
      description: "Add the item to the end of the queue",
      switch: true,
      validate: validateSwitch,
    },
  ],
  run: play,
});

cli.registerCommand({
  route: ["skip"],
  category: CONTROL_PLAYBACK,
  description: "Skip the current song",
  args: [],
  flags: [],
  run: skip,
});

cli.registerCommand({
  route: ["pause"],
  category: CONTROL_PLAYBACK,
  description: "Pause the current song",
  args: [],
  flags: [],
  run: pause,
});

cli.registerCommand({
  route: ["resume"],
  category: CONTROL_PLAYBACK,
  description: "Resume the current song",
  args: [],
  flags: [],
  run: resume,
});

cli.registerCommand({
  route: ["stop"],
  category: CONTROL_PLAYBACK,
  description: "Stop playback",
  args: [],
  flags: [],
  run: stop,
});

// Manage songs

cli.registerCommand({
  route: ["song"],
  description: MANAGE_SONGS,
  args: [],
  flags: [],
  executable: false,
});

cli.registerCommand({
  route: ["song", "list"],
  category: MANAGE_SONGS,
  description: "List all songs in the library",
  args: [],
  flags: [],
  run: songList,
});

cli.registerCommand({
  route: ["song", "add"],
  category: MANAGE_SONGS,
  description: "Add a song to the library",
  args: [
    {
      name: "name",
      description: "The name of the song to add",
      validate: validateString,
    },
    {
      name: "album",
      description: "The album of the song to add",
      validate: validateString,
    },
    {
      name: "artist",
      description: "The artist of the song to add",
      validate: validateString,
    },
    {
      name: "duration",
      description: "The duration of the song to add ([HH:]MM:SS)",
      validate: validateSongDuration,
    },
  ],
  flags: [
    {
      longName: "disc-number",
      shortName: "d",
      description: "Set the disc number for the song (default 1)",
      switch: false,
      validate: validatePositiveInteger,
    },
    {
      longName: "track-number",
      shortName: "t",
      description: "Set the track number for the song (default next empty in disc)",
      switch: false,
      validate: validatePositiveInteger,
    },
    {
      longName: "pull",
      shortName: "p",
      description: "Set whether to download the song on pull",
      switch: false,
      validate: validateOptionalBoolean,
    },
    {
      longName: "youtube-source",
      shortName: "y",
      description: "Add a YouTube source for the song",
      switch: false,
      validate: validateYouTubeSource,
    },
    {
      longName: "local-source",
      shortName: "l",
      description: "Add a local source for the song",
      switch: false,
      validate: validateLocalSource,
    },
  ],
  run: songAdd,
});

cli.registerCommand({
  route: ["song", "capture"],
  category: MANAGE_SONGS,
  description: "Search and add a song to the library",
  args: [
    {
      name: "name",
      description: "The name of the song to capture",
      validate: validateString,
      params: true,
    },
  ],
  flags: [],
  run: captureSong,
});

cli.registerCommand({
  route: ["song", "show"],
  category: MANAGE_SONGS,
  description: "Show the properties of a song",
  args: [
    {
      name: "song",
      description: "The name or ID of the song to show",
      validate: validateSong,
      params: true,
    },
  ],
  flags: [],
  run: songShow,
});

cli.registerCommand({
  route: ["song", "edit"],
  category: MANAGE_SONGS,
  description: "Edit the properties of a song",
  args: [
    {
      name: "song",
      description: "The name or ID of the song to show",
      validate: validateSong,
      params: true,
    },
  ],
  flags: [
    {
      longName: "name",
      shortName: "n",
      description: "Change the name of the song",
      switch: false,
      validate: validateString,
      params: true,
    },
    {
      longName: "album",
      shortName: "a",
      description: "Change the album of the song",
      switch: false,
      validate: validateString,
      params: true,
    },
    {
      longName: "artist",
      shortName: "x",
      description: "Change the artist of the song",
      switch: false,
      validate: validateString,
      params: true,
    },
    {
      longName: "duration",
      shortName: "d",
      description: "Change the duration of the song ([HH:]MM:SS)",
      switch: false,
      validate: validateSongDuration,
    },
    {
      longName: "disc-number",
      description: "Change the disc number for the song",
      switch: false,
      validate: validatePositiveInteger,
    },
    {
      longName: "pull",
      shortName: "p",
      description: "Change whether to download the song on pull",
      switch: false,
      validate: validateOptionalBoolean,
    },
    {
      longName: "track-number",
      shortName: "t",
      description: "Change the track number for the song",
      switch: false,
      validate: validatePositiveInteger,
    },
    {
      longName: "youtube-source",
      shortName: "y",
      description: "Change the YouTube source of the song",
      switch: false,
      validate: validateYouTubeSource,
    },
    {
      longName: "local-source",
      shortName: "l",
      description: "Change the local source of the song",
      switch: false,
      validate: validateLocalSource,
    },
  ],
  run: songEdit,
});

cli.registerCommand({
  route: ["song", "remove"],
  category: MANAGE_SONGS,
  description: "Remove a song from the library",
  args: [
    {
      name: "song",
      description: "The name or ID of the song to remove",
      validate: validateSong,
      params: true,
    },
  ],
  flags: [],
  run: songRemove,
});

// Manage albums

cli.registerCommand({
  route: ["album"],
  description: MANAGE_ALBUMS,
  args: [],
  flags: [],
  executable: false,
});

cli.registerCommand({
  route: ["album", "list"],
  category: MANAGE_ALBUMS,
  description: "List all albums in the library",
  args: [],
  flags: [],
  run: albumList,
});

cli.registerCommand({
  route: ["album", "capture"],
  category: MANAGE_ALBUMS,
  description: "Search and add an album to the library",
  args: [
    {
      name: "name",
      description: "The name of the album to capture",
      validate: validateString,
      params: true,
    },
  ],
  flags: [],
  run: captureAlbum,
});

cli.registerCommand({
  route: ["album", "show"],
  category: MANAGE_ALBUMS,
  description: "Show the properties of an album",
  args: [
    {
      name: "album",
      description: "The name of the album to show",
      validate: validateAlbum,
      params: true,
    },
  ],
  flags: [],
  run: albumShow,
});

cli.registerCommand({
  route: ["album", "edit"],
  category: MANAGE_ALBUMS,
  description: "Edit the properties of an album",
  args: [
    {
      name: "album",
      description: "The name of the album to edit",
      validate: validateAlbum,
      params: true,
    },
  ],
  flags: [
    {
      longName: "name",
      shortName: "n",
      description: "Change the name of the album",
      switch: false,
      validate: validateString,
      params: true,
    },
    {
      longName: "artist",
      shortName: "a",
      description: "Change the artist of the album",
      switch: false,
      validate: validateString,
      params: true,
    },
    {
      longName: "pull",
      shortName: "p",
      description: "Change whether to download the song on pull",
      switch: false,
      validate: validateOptionalBoolean,
      params: true,
    },
  ],
  run: albumEdit,
});

cli.registerCommand({
  route: ["album", "remove"],
  category: MANAGE_ALBUMS,
  description: "Remove an album from the library",
  args: [
    {
      name: "album",
      description: "The name of the album to remove",
      validate: validateAlbum,
      params: true,
    },
  ],
  flags: [],
  run: albumRemove,
});

// Manage artists

cli.registerCommand({
  route: ["artist"],
  description: MANAGE_ARTISTS,
  args: [],
  flags: [],
  executable: false,
});

cli.registerCommand({
  route: ["artist", "list"],
  category: MANAGE_ARTISTS,
  description: "List all artists in the library",
  args: [],
  flags: [],
  run: artistList,
});

cli.registerCommand({
  route: ["artist", "capture"],
  category: MANAGE_ARTISTS,
  description: "Search and add an artist to the library",
  args: [
    {
      name: "name",
      description: "The name of the artist to capture",
      validate: validateString,
      params: true,
    },
  ],
  flags: [],
  run: captureArtist,
});

cli.registerCommand({
  route: ["artist", "show"],
  category: MANAGE_ARTISTS,
  description: "Show the properties of an artist",
  args: [
    {
      name: "artist",
      description: "The name of the artist to show",
      validate: validateArtist,
      params: true,
    },
  ],
  flags: [],
  run: artistShow,
});

cli.registerCommand({
  route: ["artist", "edit"],
  category: MANAGE_ARTISTS,
  description: "Edit the properties of an artist",
  args: [
    {
      name: "artist",
      description: "The name of the artist to edit",
      validate: validateArtist,
      params: true,
    },
  ],
  flags: [
    {
      longName: "name",
      shortName: "n",
      description: "Change the name of the artist",
      switch: false,
      validate: validateString,
      params: true,
    },
    {
      longName: "pull",
      shortName: "p",
      description: "Change whether to download the song on pull",
      switch: false,
      validate: validateOptionalBoolean,
      params: true,
    },
  ],
  run: artistEdit,
});

cli.registerCommand({
  route: ["artist", "remove"],
  category: MANAGE_ARTISTS,
  description: "Remove an artist from the library",
  args: [
    {
      name: "artist",
      description: "The name of the artist to remove",
      validate: validateArtist,
      params: true,
    },
  ],
  flags: [],
  run: artistRemove,
});

// Manage downloads

cli.registerCommand({
  route: ["pull"],
  category: MANAGE_DOWNLOADS,
  description: "Download all missing songs in the library",
  args: [],
  flags: [],
  run: pull,
});

cli.registerCommand({
  route: ["purge"],
  category: MANAGE_DOWNLOADS,
  description: "Remove downloads for songs not set to pull",
  args: [],
  flags: [],
  run: purge,
});

// Manage axes

cli.registerCommand({
  route: ["axis"],
  description: MANAGE_AXES,
  args: [],
  flags: [],
  executable: false,
});

cli.registerCommand({
  route: ["axis", "list"],
  category: MANAGE_AXES,
  description: "List all mood axes",
  args: [],
  flags: [],
  run: axisList,
});

cli.registerCommand({
  route: ["axis", "add"],
  category: MANAGE_AXES,
  description: "Add a new mood axis",
  args: [
    {
      name: "name",
      description: "The name of the mood axis",
      validate: validateString,
    },
    {
      name: "min",
      description: "The minimum value of the axis",
      validate: validateInteger,
    },
    {
      name: "max",
      description: "The maximum value of the axis",
      validate: validateInteger,
    },
  ],
  flags: [],
  run: axisAdd,
});

cli.registerCommand({
  route: ["axis", "show"],
  category: MANAGE_AXES,
  description: "Show the properties of a mood axis",
  args: [
    {
      name: "axis",
      description: "The name of the axis to show",
      validate: validateAxis,
      params: true,
    },
  ],
  flags: [],
  run: axisShow,
});

cli.registerCommand({
  route: ["axis", "edit"],
  category: MANAGE_AXES,
  description: "Edit the properties of a mood axis",
  args: [
    {
      name: "axis",
      description: "The name of the axis to edit",
      validate: validateAxis,
      params: true,
    },
  ],
  flags: [
    {
      shortName: "n",
      longName: "name",
      description: "Change the name of the axis",
      switch: false,
      validate: validateString,
      params: true,
    },
    {
      shortName: "m",
      longName: "min",
      description: "Change the minimum value of the axis",
      switch: false,
      validate: validateInteger,
    },
    {
      shortName: "x",
      longName: "max",
      description: "Change the maximum value of the axis",
      switch: false,
      validate: validateInteger,
    },
  ],
  run: axisEdit,
});

cli.registerCommand({
  route: ["axis", "remove"],
  category: MANAGE_AXES,
  description: "Remove a mood axis",
  args: [
    {
      name: "axis",
      description: "The name of the axis to remove",
      validate: validateAxis,
      params: true,
    },
  ],
  flags: [],
  run: axisRemove,
});

// Manage config

cli.registerCommand({
  route: ["config", "status"],
  category: MANAGE_CONFIG,
  description: "Show all configuration options",
  args: [],
  flags: [],
  run: configStatus,
});

cli.registerCommand({
  route: ["config", "get"],
  category: MANAGE_CONFIG,
  description: "Get a configuration value",
  args: [
    {
      name: "key",
      description: "The configuration option to show",
      validate: validateConfigKey,
    },
  ],
  flags: [],
  run: configGet,
});

cli.registerCommand({
  route: ["config", "set"],
  category: MANAGE_CONFIG,
  description: "Set a configuration value",
  args: [
    {
      name: "key",
      description: "The configuration option to set",
      validate: validateConfigKey,
    },
    {
      name: "value",
      description: "The new value to set",
      validate: validateConfigValue,
    },
  ],
  flags: [],
  run: configSet,
});

process.exit(await cli.handle(args));
