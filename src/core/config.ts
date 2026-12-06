import os from "node:os";
import path from "node:path";
import z from "zod";

export const HOME_PATH = os.homedir();
export const PORT = 8634;

export const ConfigSchema = z.object({
  musicPath: z.string().default(path.join(HOME_PATH, "Music")),
  concurrentDownloads: z.int().gt(0).default(5),
  concurrentTasks: z.int().gt(0).default(10),
  defaultPull: z.boolean().default(true),
  statusHistoryItems: z.int().gte(0).default(5),
  statusQueueItems: z.int().gte(0).default(20),
});

export type Config = z.infer<typeof ConfigSchema>;
