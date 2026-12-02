import { readFileSync } from "node:fs";
import { validateRegistrySnapshot } from "./policy-learning-shadow.mjs";
const registry=JSON.parse(readFileSync(new URL("./approved-registry.json", import.meta.url), "utf8"));
validateRegistrySnapshot(registry);
if (registry.rules.length) {
  console.error("Non-empty approved registry requires documented production evidence and separate review");
  process.exitCode=1;
} else console.log("No production learning rules activated: PASS");
