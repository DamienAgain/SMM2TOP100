/* Fetches level/leaderboard data from the Apps Script backend and writes it
out as static JSON files under data/
Run by .github/workflows/update-data.yml on a schedule. Requires Node 18+
*/

import { writeFile, mkdir } from 'node:fs/promises';

const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw3bkaeHx8a55fqG1TCA64auYFmmZTc-1MBC0d69fV-lwEPMwYWIxRjz0lkzRqtaLmT/exec';

async function fetchJson(action) {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=${action}`);
    if (!res.ok) {
        throw new Error(`${action} request failed: HTTP ${res.status}`);
    }
    const text = await res.text();
    const trimmed = text.trim();


    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        return JSON.parse(trimmed);
    }
    const open = trimmed.indexOf('(');
    const close = trimmed.lastIndexOf(')');
    if (open === -1 || close === -1 || close <= open) {
        throw new Error(`${action}: response wasn't JSON or JSONP: ${trimmed.slice(0, 200)}`);
    }
    return JSON.parse(trimmed.slice(open + 1, close));
}

async function main() {
    const generatedAt = new Date().toISOString();

    const levelsData = await fetchJson('getAllLevels');
    if (!levelsData || !levelsData.success || !Array.isArray(levelsData.levels)) {
        throw new Error('getAllLevels response missing success/levels');
    }

    const leaderboardData = await fetchJson('getLeaderboard');
    if (!leaderboardData || !leaderboardData.success || !Array.isArray(leaderboardData.players)) {
        throw new Error('getLeaderboard response missing success/players');
    }

    await mkdir('data', { recursive: true });

    await writeFile(
        'data/levels.json',
        JSON.stringify({ success: true, levels: levelsData.levels, generatedAt }, null, 2) + '\n'
    );
    await writeFile(
        'data/leaderboard.json',
        JSON.stringify({ success: true, players: leaderboardData.players, generatedAt }, null, 2) + '\n'
    );

    console.log(
        `Wrote data/levels.json (${levelsData.levels.length} levels) and ` +
        `data/leaderboard.json (${leaderboardData.players.length} players) at ${generatedAt}`
    );
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
