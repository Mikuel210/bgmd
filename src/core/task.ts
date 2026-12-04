export enum WarningState {
  Success,
  Warning,
  Failure,
}

export type WarningResult<T = void> =
  | { state: WarningState.Success; value: T }
  | { state: WarningState.Warning; message: string }
  | { state: WarningState.Failure; error: string };
