import { useEffect, useMemo, useState } from "react";
import type { RightStickSetting } from "@senscope/domain";
import { loadBetaRightStickGeometryAsset } from "../dataset/rightStickGeometry";
import { rawCanvasSize } from "../viewer";
import { rightStickMapChoices } from "./rightStickDesignMaps";

function cacheRightStickAsset<T>(load: () => Promise<T>) {
  let request: Promise<T> | undefined;
  return () => request ??= load().catch(error => { request = undefined; throw error; });
}
const rightGeometry = cacheRightStickAsset(loadBetaRightStickGeometryAsset);
const rightProjections = cacheRightStickAsset(async () => {
  const {loadBetaRightStickParameterProjections} = await import("../dataset/rightStickParameterProjections");
  return loadBetaRightStickParameterProjections((await rightGeometry()).bytes);
});
const standingSmash = cacheRightStickAsset(async () => {
  const {loadBetaRightStickStandingCSmash} = await import("../dataset/rightStickStandingCSmash");
  return loadBetaRightStickStandingCSmash((await rightGeometry()).bytes);
});

function useRightStickAsset<T>(load: () => Promise<T>, enabled: boolean) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void load().then(value => {
      if (active) { setData(value); setFailed(false); }
    }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [load, enabled, attempt]);
  return {data, failed, retry: () => {setFailed(false); setAttempt(value => value + 1);}};
}

export function useRightStickDesignData(setting: RightStickSetting | undefined) {
  const conversion = useRightStickAsset(rightGeometry, setting !== undefined);
  const geometry = conversion.data?.geometry;
  const projections = useRightStickAsset(rightProjections, setting !== undefined && !!geometry);
  const gameplay = useRightStickAsset(standingSmash, setting === "C_STICK_SMASH" && !!geometry);
  const maps = useMemo(() => setting ? rightStickMapChoices(setting, projections.data, gameplay.data) : [], [setting, projections.data, gameplay.data]);
  const outputs = useMemo(() => setting && geometry?.reachableOutputs(setting).map(output => ({
    ...output, effective_x: output.effective.x, effective_y: output.effective.y,
  })), [geometry, setting]);
  const rawToEffective = useMemo(() => {
    if (!geometry || !setting) return undefined;
    return Array.from({length: rawCanvasSize ** 2}, (_, cell) => {
      const raw = {raw_x: cell % rawCanvasSize, raw_y: rawCanvasSize - 1 - Math.floor(cell / rawCanvasSize)};
      return {...raw, output_id: geometry.lookup(setting, raw).outputId};
    });
  }, [geometry, setting]);
  return {conversion, geometry, projections, gameplay, maps, outputs, rawToEffective};
}

export type RightStickDesignData = ReturnType<typeof useRightStickDesignData>;
