import path from "node:path";
import { createStore, type Result } from "onectl";
import { unknown } from "zod/v3";
import { type Config, ConfigSchema, HOME_PATH } from "../core/config";

const CONFIG_FILENAME = "config.json";
const store = createStore(path.join(HOME_PATH, ".config/bgmd"));
let queue: Promise<unknown> = Promise.resolve();

function withConfig<T>(predicate: (config: Config) => Promise<Result<T>>): Promise<Result<T>> {
  const next = queue.then(async (): Promise<Result<T>> => {
    // Load config
    const loadResult = await store.load<Config>(CONFIG_FILENAME, ConfigSchema);

    if (!loadResult.success) {
      return {
        success: false,
        error: `Failed to load config: ${loadResult.error}`,
      };
    }

    const config = loadResult.value;

    // Run operation
    const operationResult = await predicate(config);
    if (!operationResult.success) return operationResult;

    // Save library
    const saveResult = await store.save(CONFIG_FILENAME, config);

    if (!saveResult.success) {
      return {
        success: false,
        error: `Failed to save config: ${saveResult.error}`,
      };
    }

    return operationResult;
  });

  queue = next;
  return next;
}

// Config management
export function getConfig(): Promise<Result<Config>> {
  return withConfig(async (config): Promise<Result<Config>> => {
    return {
      success: true,
      value: config,
    };
  });
}

export function setConfig(newConfig: Config): Promise<Result<Config>> {
  return withConfig(async (oldConfig): Promise<Result<Config>> => {
    Object.assign(oldConfig, newConfig);

    return {
      success: true,
      value: oldConfig,
    };
  });
}

export function getConfigKey(key: string): Promise<Result<unknown>> {
  return withConfig(async (config): Promise<Result<unknown>> => {
    const keyResult = ConfigSchema.keyof().safeParse(key);

    if (!keyResult.success) {
      return {
        success: false,
        error: "Configuration key not found",
      };
    }

    return {
      success: true,
      value: config[keyResult.data],
    };
  });
}

export function setConfigKey(key: string, value: unknown): Promise<Result<Config>> {
  return withConfig(async (config): Promise<Result<Config>> => {
    const keyResult = ConfigSchema.keyof().safeParse(key);

    if (!keyResult.success) {
      return {
        success: false,
        error: "Configuration key not found",
      };
    }

    const keyValue = keyResult.data;
    const valueResult = ConfigSchema.shape[keyValue].safeParse(value);

    if (!valueResult.success) {
      return {
        success: false,
        error: "Invalid value type",
      };
    }

    Object.assign(config, { [keyValue]: valueResult.data });

    return {
      success: true,
      value: config,
    };
  });
}
