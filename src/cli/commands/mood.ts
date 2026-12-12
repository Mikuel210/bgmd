import { type Argument, type Flag, logObject } from "onectl";
import { delete_axis, get_axis, post_axis, put_axis } from "../connection";
import { stringifyAxis } from "../formatter";
import type { Axis } from "../../core/library";

export async function axisList(args: Argument[], flags: Flag[]): Promise<number> {
  const result = await get_axis();

  if (!result.success) {
    console.error(`Failed to fetch axes: ${result.error}`);
    return 1;
  }

  for (const axis of result.value) console.log(stringifyAxis(axis));

  return 0;
}

export async function axisAdd(args: Argument[], flags: Flag[]): Promise<number> {
  const name = args[0]!.value as string;
  const min = args[1]!.value as number;
  const max = args[2]!.value as number;

  // Add axis
  const addResult = await post_axis({ name, min, max });

  if (!addResult.success) {
    console.error(addResult.error);
    return 1;
  }

  console.log(`Axis added: ${stringifyAxis(addResult.value)}`);
  return 0;
}

export async function axisShow(args: Argument[], flags: Flag[]): Promise<number> {
  const axis = args[0]!.value as Axis;
  logObject(axis);

  return 0;
}

export async function axisEdit(args: Argument[], flags: Flag[]): Promise<number> {
  const oldAxis = args[0]!.value as Axis;
  let changesMade = false;

  let newAxis = {
    name: oldAxis.name,
    max: oldAxis.max,
    min: oldAxis.min,
  };

  for (const flag of flags) {
    switch (flag.longName) {
      case "name":
        newAxis.name = flag.value as string;
        break;
      case "min":
        newAxis.min = flag.value as number;
        break;
      case "max":
        newAxis.max = flag.value as number;
        break;
    }

    changesMade = true;
  }

  // Edit axis
  if (!changesMade) {
    console.log("No changes made");
    return 0;
  }

  const result = await put_axis(oldAxis, newAxis);

  if (!result.success) {
    console.error(result.error);
    return 1;
  }

  console.log(`Axis updated: ${stringifyAxis(newAxis)}`);
  return 0;
}

export async function axisRemove(args: Argument[], flags: Flag[]): Promise<number> {
  const axis = args[0]!.value as Axis;
  const result = await delete_axis(axis);

  if (!result.success) {
    console.error(`Failed to remove axis: ${result.error}`);
    return 1;
  }

  console.log(`Axis removed: ${stringifyAxis(axis)}`);
  return 0;
}
