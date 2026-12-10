/**
 * Companion apps listed on the Apps page.
 *
 * A hardcoded catalog of separate desktop apps, each with its own installer and its own
 * uninstall entry in the OS. Daybook only links to their downloads; it never installs,
 * hosts or uninstalls them. Once installed, each app updates itself.
 *
 * When a companion ships a new version, bump its `version` here (the links are built from it).
 */
export interface CompanionApp {
  id: string;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  version: string;
  repo: string;
  /** file names on the GitHub release, from the version */
  files: { mac: (v: string) => string; win: (v: string) => string };
  /** Mac builds are unsigned: what to paste in Terminal if macOS won't open it */
  macFirstOpen?: string;
  points: string[];
}

export const COMPANION_APPS: CompanionApp[] = [
  {
    id: 'stickies',
    name: 'Stickies',
    tagline: 'Paper reminders that land on your desktop',
    description:
      'Write a reminder the way you’d say it, “send the deck fri 4pm”, and it drops onto your screen as a paper note when it’s due. It works alongside Daybook and reads your name and work hours from it, without touching your tasks.',
    icon: '/apps/stickies.png',
    version: '1.0.0',
    repo: 'GautamPatoliya/stickies-desktop',
    files: {
      mac: (v) => `Stickies-${v}-arm64.dmg`,
      win: (v) => `Stickies-Setup-${v}.exe`,
    },
    macFirstOpen: 'xattr -cr /Applications/Stickies.app && open /Applications/Stickies.app',
    points: [
      'Notes land on your screen without stealing your keyboard',
      'Waits while you present or share your screen',
      'Repeats, checklists, snooze, and a menu bar ghost',
    ],
  },
];

export function downloadUrl(app: CompanionApp, os: 'mac' | 'win'): string {
  const file = app.files[os](app.version);
  return `https://github.com/${app.repo}/releases/download/v${app.version}/${file}`;
}

export function releasesUrl(app: CompanionApp): string {
  return `https://github.com/${app.repo}/releases/latest`;
}
