import { useState } from "react";
import { type Platform, shortcutUrlPrefix } from "../platform";

/** How to send links to LinkVault from other apps, for the device the app is open on. */
export function SaveFromAppsGuide({ platform, origin }: { platform: Platform; origin: string }) {
  return (
    <section className="guide" aria-label="Save from other apps">
      <h3>Save from other apps</h3>
      {platform === "ios" && <IosSteps origin={origin} />}
      {platform === "android" && <AndroidSteps />}
      {platform === "other" && <p className="hint">Copy a link, then tap + in LinkVault. On a phone, LinkVault can also appear in the Share menu: open this page there for the steps.</p>}
    </section>
  );
}

function AndroidSteps() {
  return (
    <ol>
      <li>In Chrome, tap ⋮ → <strong>Add to home screen → Install</strong>.</li>
      <li>In Instagram, LinkedIn, YouTube or any app, tap <strong>Share → LinkVault</strong>.</li>
    </ol>
  );
}

function IosSteps({ origin }: { origin: string }) {
  const prefix = shortcutUrlPrefix(origin);
  return (
    <>
      <p className="hint">iPhone doesn't let web apps join the Share menu, so a one-time Shortcut does it.</p>
      <ol>
        <li>
          Open the <strong>Shortcuts</strong> app, tap <strong>+</strong>, and name it <strong>Save to LinkVault</strong>.
        </li>
        <li>
          Tap <strong>ⓘ</strong> and turn on <strong>Show in Share Sheet</strong>.
        </li>
        <li>
          Add the action <strong>URL Encode</strong> (it uses the <em>Shortcut Input</em>).
        </li>
        <li>
          Add the action <strong>Text</strong>: paste the address below, then insert the <em>URL Encoded Text</em> at its end.
        </li>
        <li>
          Add the action <strong>Open URLs</strong> (it uses the <em>Text</em>).
        </li>
        <li>
          In any app, tap <strong>Share → Save to LinkVault</strong>. The first time, sign in once in Safari too: Safari and the
          home-screen app keep separate sign-ins.
        </li>
      </ol>
      <CopyField value={prefix} />
    </>
  );
}

function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="copy-field">
      <code>{value}</code>
      <button type="button" className="secondary" onClick={() => void copy()}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
