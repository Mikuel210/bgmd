import { type Argument, type Flag, logObject } from "onectl";
import { get_config, get_configKey, put_configKey } from "../connection";

export async function configStatus(args: Argument[], flags: Flag[]): Promise<number> {
  const result = await get_config();

  if (!result.success) {
    console.error(result.error);
    return 1;
  }

  logObject(result.value);
  return 0;
}

export async function configGet(args: Argument[], flags: Flag[]): Promise<number> {
  const key = args[0]!.value as string;
  const result = await get_configKey(key);

  if (!result.success) {
    console.error(result.error);
    return 1;
  }

  console.log(result.value);
  return 0;
}

export async function configSet(args: Argument[], flags: Flag[]): Promise<number> {
  const key = args[0]!.value as string;
  const value = args[1]!.value;
  const result = await put_configKey(key, value);

  if (!result.success) {
    console.error(result.error);
    return 1;
  }

  console.log(`Set ${key}: ${value}`);
  return 0;
}
