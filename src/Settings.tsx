import { useState } from "react";
import { Account } from "./SignIn";
import { canSync, useAccount } from "./account";
import { makeBackup, parseBackup, restoreBackup, type Restored } from "./backup";
import type { Settings } from "./store";
import { Choice, Icon, Switch } from "./ui";

interface Change {
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
}

export const THEMES = [["dark", "Dark"], ["light", "Light"], ["device", "Automatic"]] as const;
export const FRONTS = [["word", "On its own"], ["sentence", "In its sentence"]] as const;

export function TextSize({ settings, change }: Change) {
  return (
    <div className="row">
      <span>Text size</span>
      <div className="stepper">
        <button aria-label="Smaller text" disabled={settings.size <= 22} onClick={() => change({ size: settings.size - 2 })}>A−</button>
        <button aria-label="Larger text" disabled={settings.size >= 46} onClick={() => change({ size: settings.size + 2 })}>A+</button>
      </div>
    </div>
  );
}

export function SettingsScreen({ settings, change, refresh }: Change & { refresh: () => Promise<void> }) {
  return (
    <main className="screen">
      <h1>Settings</h1>
      {canSync && <Account />}
      <section className="panel">
        <h2>Reading</h2>
        <p className="ar sample" lang="ar" dir="rtl" style={{ fontSize: settings.size }}>{settings.tashkil ? "طَلَبُ الْعِلْمِ فَرِيضَةٌ" : "طلب العلم فريضة"}</p>
        <TextSize settings={settings} change={change} />
        <Switch label="Tashkil" on={settings.tashkil} set={(tashkil) => change({ tashkil })} />
        <Switch label="Full warning on rough English" on={!settings.smallWarning} set={(full) => change({ smallWarning: !full })} />
        <Choice name="theme" legend="Default look" options={THEMES} value={settings.theme} set={(theme) => change({ theme })} />
        <p className="soft small">The app opens in this look every time. Automatic follows your phone or computer.</p>
      </section>
      <section className="panel">
        <h2>Review</h2>
        <Choice name="front" legend="Show each word" options={FRONTS} value={settings.front} set={(front) => change({ front })} />
      </section>
      <Backup refresh={refresh} />
    </main>
  );
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

function said({ words, books, updated }: Restored): string {
  const added = [books && count(books, "book"), words && count(words, "word")].filter(Boolean).join(" and ");
  const places = updated ? `Your place, bookmarks or corrections were updated in ${count(updated, "book")}.` : "";
  return [added && `${added} restored.`, places].filter(Boolean).join(" ") || "Everything in this backup is already here.";
}

function Backup({ refresh }: { refresh: () => Promise<void> }) {
  const [note, setNote] = useState<{ text: string; bad?: boolean }>();
  const [busy, setBusy] = useState(false);
  const { email } = useAccount();

  async function run(work: () => Promise<string | undefined>, failed: string) {
    setBusy(true);
    setNote(undefined);
    try {
      const text = await work();
      if (text) setNote({ text });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : failed, bad: true });
    }
    setBusy(false);
  }

  const save = () => run(async () => {
    const url = URL.createObjectURL(await makeBackup());
    const a = document.createElement("a");
    a.href = url;
    a.download = `msa-muscle-backup-${new Date().toLocaleDateString("en-CA")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return undefined;
  }, "The backup couldn't be made.");

  const bring = (file: File) => run(async () => {
    const backup = parseBackup(await file.text());
    try {
      return said(await restoreBackup(backup));
    } catch {
      throw new Error("Not everything could be saved on this device. It may be out of space. What was here before is still here.");
    } finally {
      await refresh();
    }
  }, "The backup couldn't be read.");

  return (
    <section className="panel">
      <h2>Backup</h2>
      <p className="soft">{email
        ? "Your books, bookmarks, corrections, reading places, saved words and settings are on this device and in your account. A backup file is one more copy, for yourself."
        : "Your books, bookmarks, corrections, reading places, saved words and settings are kept only on this device. Save a backup file to keep them safe or to move them to another device."}</p>
      <div className="adds">
        <button className="line" disabled={busy} onClick={() => void save()}><Icon name="save" />Save a backup</button>
        <label className="line">
          <Icon name="restore" />Restore a backup
          <input type="file" disabled={busy} accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void bring(f); }} />
        </label>
      </div>
      {busy && <p role="status">One moment…</p>}
      {note && <p role={note.bad ? "alert" : "status"} className={note.bad ? "error" : undefined}>{note.text}</p>}
    </section>
  );
}
