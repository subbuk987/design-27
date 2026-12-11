import { create as mount } from "./fig/core/engine.js";
import figure from "./fig/catalog/seismograph.js";

export const create = (el, opts = {}) => mount(el, figure, { mode: "informative", ...opts });
export default figure;
