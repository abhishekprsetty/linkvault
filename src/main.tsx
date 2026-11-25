import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { createAppDeps } from "./composition";
import { readConfig } from "./config/env";
import { App } from "./ui/App";
import { SetupNeeded } from "./ui/components/SetupNeeded";
import { DepsProvider } from "./ui/deps";
import { consumeIncomingShare } from "./ui/shareRoute";
import "./ui/styles.css";

registerSW({ immediate: true });

const config = readConfig();
// Read once, before React renders: the address bar is cleared as it is read.
const incomingShare = consumeIncomingShare();
const root = createRoot(document.getElementById("root")!);

root.render(
  <StrictMode>
    {config ? (
      <DepsProvider deps={createAppDeps(config)}>
        <App incomingShare={incomingShare} />
      </DepsProvider>
    ) : (
      <SetupNeeded />
    )}
  </StrictMode>,
);
