import type { Settings } from "./store";

export function Colours({ settings, change }: { settings: Settings; change: (patch: Partial<Settings>) => void }) {
  return (
    <label className="row">
      <span>Colours</span>
      <select value={settings.theme} onChange={(e) => change({ theme: e.target.value as Settings["theme"] })}>
        <option value="auto">Same as device</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
