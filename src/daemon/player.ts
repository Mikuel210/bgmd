import { sleep, type Socket } from "bun";
import type { Result } from "onectl";
import type { Entity, Song, Status } from "../core/library";

const Player = require("mpris-service");

let status: Status = { playing: false, history: [] };
let process: Bun.Subprocess | null = null;
let socketPath: string | null = null;
let socket: Socket | null = null;

let playTime: number;
let pauseTime: number;

const player = Player({
  name: "bgmd",
  identity: "bgmd",
  supportedInterfaces: ["player"],
});

player.getPosition = function() {
  if (!status.playing) return 0;

  if (status.paused) {
    return (pauseTime - playTime) * 1000;
  } else {
    return (Date.now() - playTime) * 1000;
  }
};

export const getStatus = () => status;

export function songsFromEntity(entity: Entity): Song[] {
  switch (entity.type) {
    case "song":
      return [entity.value];
    case "album":
      return entity.value.songs;
    case "artist":
      return entity.value.albums.map((e) => e.songs).flat();
  }
}

export function playReplace(songs: Song[]): Result<Status> {
  if (status.playing) {
    status.history.push(status.song);
  }

  status = {
    playing: true,
    paused: false,
    song: songs[0]!,
    queue: songs.slice(1),
    history: status.history,
  };

  const result = play();
  if (!result.success) return result;

  return {
    success: true,
    value: status,
  };
}

export function playNext(songs: Song[]): Result<Status> {
  if (!status.playing) return playReplace(songs);

  status = {
    playing: true,
    paused: false,
    song: status.song,
    queue: songs.concat(status.queue),
    history: status.history,
  };

  return {
    success: true,
    value: status,
  };
}

export function playLast(songs: Song[]): Result<Status> {
  if (!status.playing) return playReplace(songs);

  status = {
    playing: true,
    paused: false,
    song: status.song,
    queue: status.queue.concat(songs),
    history: status.history,
  };

  return {
    success: true,
    value: status,
  };
}

function play(): Result<Status> {
  if (process) process.kill();

  if (!status.playing) {
    return {
      success: true,
      value: status,
    };
  }

  const song = status.song;

  if (!song) {
    return {
      success: true,
      value: status,
    };
  }

  // Spawn mpv process
  let command: string[] = [];
  const format =
    "--ytdl-format=bestaudio[protocol=m3u8_native]/best[protocol=m3u8_native]/bestaudio/best";
  socketPath = `/tmp/mpv-${crypto.randomUUID()}.sock`;

  if (song.localSource) {
    command = ["mpv", `--input-ipc-server=${socketPath}`, song.localSource, "--aid=1", format];
  } else if (song.youtubeSource) {
    command = [
      "mpv",
      `--input-ipc-server=${socketPath}`,
      song.youtubeSource,
      "--no-video",
      "--aid=1",
      format,
    ];
  } else {
    return {
      success: false,
      error: "No source available",
    };
  }

  process = Bun.spawn(command, {
    onExit(_, exitCode) {
      if (exitCode == 4) return;
      skip();
    },
  });

  connect(socketPath);

  // playerctl integration
  player.metadata = {
    "mpris:trackid": player.objectPath("track/0"),
    "mpris:length": song.durationMs * 1000,
    "xesam:title": song.name,
    "xesam:album": song.album,
    "xesam:artist": [song.artist],
  };

  player.playbackStatus = Player.PLAYBACK_STATUS_PLAYING;
  playTime = Date.now();

  return {
    success: true,
    value: status,
  };
}

async function connect(path: string): Promise<void> {
  for (let i = 0; i < 50; i++) {
    try {
      socket = await Bun.connect({
        unix: path,
        socket: {
          open(_) {},
          data(_, chunk) {},
          close(_) {},
          error(_, error) {
            console.error(`mpv IPC error: ${error}`);
          },
        },
      });

      return;
    } catch {
      await sleep(20);
    }
  }
}

function send(command: any[], request_id?: number) {
  socket?.write(JSON.stringify({ command, request_id }) + "\n");
}

export function skip(): Status {
  if (!status.playing) return status;
  if (process != null) kill();

  if (status.queue.length == 0) {
    stop();
    return status;
  }

  status.history.push(status.song);

  status = {
    playing: true,
    paused: false,
    song: status.queue[0]!,
    queue: status.queue.slice(1),
    history: status.history,
  };

  play();
  return status;
}

export function pause(): Status {
  if (!status.playing || status.paused || !process || !socket) return status;

  send(["set_property", "pause", true]);
  status.paused = true;

  player.playbackStatus = Player.PLAYBACK_STATUS_PAUSED;
  pauseTime = Date.now();
  return status;
}

export function resume(): Status {
  if (!status.playing || !status.paused || !process || !socket) return status;

  send(["set_property", "pause", false]);
  status.paused = false;
  player.playbackStatus = Player.PLAYBACK_STATUS_PLAYING;
  playTime += Date.now() - pauseTime;

  return status;
}

export function stop(): Status {
  kill();

  if (status.playing) {
    status.history.push(status.song);
  }

  status = {
    playing: false,
    history: status.history,
  };

  player.playbackStatus = Player.PLAYBACK_STATUS_STOPPED;
  return status;
}

function kill() {
  if (!process) return;

  process.kill();
  process = null;
  socket = null;
}

player.on("quit", stop);
player.on("stop", stop);
player.on("next", skip);
player.on("pause", pause);
player.on("play", resume);
player.on("playpause", resume);

player.on("position", function(us: { trackId: string; position: number }) {
  send(["seek", us.position / 1_000_000, "absolute"]);
  playTime = Date.now() - us.position / 1000;
});
