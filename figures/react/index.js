// Thin React wrapper over the Cutfold engine. React comes from the host project; Design 27 does not depend on it.
// The box reserves the viewBox aspect ratio during SSR, so the figure adds no layout shift (A1).
import { createElement, useEffect, useRef } from "react";
import { create } from "../core/engine.js";

export function Cutfold({ figure, className, style, ...opts }) {
  const ref = useRef(null);
  const key = JSON.stringify(opts);
  useEffect(() => {
    const live = create(ref.current, figure, opts);
    return () => live.destroy();
    // opts is compared by its JSON so a new object with the same values does not remount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [figure, key]);
  const [, , w, h] = figure.viewBox.split(/\s+/);
  return createElement("div", { ref, className, style: { aspectRatio: `${w} / ${h}`, position: "relative", ...style } });
}
