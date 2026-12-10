// Since a Windows update (build 26300, 2026-12-09) the Stream Deck app cannot read back its encrypted plugin settings
// after a restart (its key in Windows Credential Manager is gone: CredRead error 1168), and hands every plugin empty
// global settings. A plain copy outside the plugin folder (which a reinstall replaces) brings them back.
// The OBS WebSocket password is in it too, unencrypted (as OBS keeps it in its own config); chosen 2026-12-11.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { FLAVOUR } from '../flavour.js'

type Settings = Record<string, unknown>
/** One file per plugin built from this source (OBS, FreecShot). */
export const BACKUP_FILE = join(process.env.APPDATA ?? homedir(), FLAVOUR.uuid, 'settings-backup.json')
const filled = (s: unknown): s is Settings => typeof s === 'object' && s !== null && Object.keys(s).length > 0

/**
 * The app's settings laid over the backup, and the result backed up. The app may hand over nothing or only what the
 * settings screen just changed (it starts from the same unreadable store), so nothing it leaves out is lost.
 * `restored` says the result has more than the app sent, so the caller can write it back to the app.
 */
export function recoverSettings(received: unknown, file = BACKUP_FILE): { settings: Settings; restored: boolean } {
	const got = filled(received) ? received : {}
	let old: string | undefined
	let backup: Settings = {}
	try {
		old = readFileSync(file, 'utf8')
		const parsed: unknown = JSON.parse(old)
		if (filled(parsed)) backup = parsed
	} catch {}
	const settings = { ...backup, ...got }
	const json = JSON.stringify(settings)
	if (filled(got) && json !== old)
		try {
			mkdirSync(dirname(file), { recursive: true })
			writeFileSync(file, json)
		} catch (e) {
			console.error('settings backup not written:', e)
		}
	return { settings, restored: json !== JSON.stringify(got) }
}
