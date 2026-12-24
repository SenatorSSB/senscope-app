export type MaterialActionKind =
  | "load-library-record"
  | "delete-library-record"
  | "import-profile"
  | "delete-modifier"
  | "clear-modifier-assignments";

export type MaterialActionResult = {
  message: string;
  status?: "success" | "error" | "stale";
};

export type PendingMaterialAction = {
  kind: MaterialActionKind;
  targetId: string;
  targetLabel: string;
  initiatorId: string;
  execute: () => MaterialActionResult;
};

export type MaterialActionControls = {
  pendingAction: PendingMaterialAction | undefined;
  requestAction: (action: PendingMaterialAction) => void;
  cancelAction: () => void;
  confirmAction: () => void;
};

export const immediateMaterialActionControls: MaterialActionControls = {
  pendingAction: undefined,
  requestAction: (action) => {
    action.execute();
  },
  cancelAction: () => undefined,
  confirmAction: () => undefined
};

export function isPendingMaterialAction(
  pendingAction: PendingMaterialAction | undefined,
  kind: MaterialActionKind,
  targetId: string
): boolean {
  return pendingAction?.kind === kind && pendingAction.targetId === targetId;
}
