// PostToolUse hook (matcher: Write). When Write CREATES a new file, remind Claude to run
// the security-audit skill on it. Overwrites and exempt paths are ignored.
// Reads the hook payload as JSON on stdin; prints hook JSON on stdout. Never blocks.
import path from 'node:path';

// Directory names exempt at any depth (e.g. client/dist/, server/node_modules/).
const EXEMPT_SEGMENTS = ['dist', 'node_modules'];
// Path prefixes exempt from the repo root.
const EXEMPT_DIRS = [
  'docs/design-reference/screenshots/',
  'scratch/',
  'client/scratch/',
];
const EXEMPT_NAMES = ['.gitkeep'];

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  try {
    const p = JSON.parse(raw);
    if (p.tool_name !== 'Write' || p.tool_response?.type !== 'create') return;

    const file = p.tool_input?.file_path ?? p.tool_response?.filePath;
    if (!file) return;

    const root = p.cwd ?? process.cwd();
    const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join('/');
    if (rel.startsWith('..')) return; // outside the repo
    const lower = rel.toLowerCase();
    if (EXEMPT_NAMES.includes(path.posix.basename(lower))) return;
    if (EXEMPT_DIRS.some((d) => lower.startsWith(d))) return;
    if (lower.split('/').slice(0, -1).some((s) => EXEMPT_SEGMENTS.includes(s))) return;

    // The filename is untrusted text going into model context: drop control chars, cap length.
    const safeRel = rel.replace(/[^\x20-\x7e]/g, '?').slice(0, 200);

    const msg =
      `A new file was just created: ${safeRel}. Per CLAUDE.md ("Security audit on new files"), ` +
      `invoke the security-audit skill in focused/guidance mode on this file now, before finishing. ` +
      `Check it against this repo's trust boundaries (applicant PII, unauthenticated write endpoints, ` +
      `NoSQL injection, input validation, secrets, new dependencies). ` +
      `Report "no issues" or the findings with severity and the smallest fix.`;
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg },
      })
    );
  } catch {
    // Malformed input: do nothing rather than disturb the session.
  }
});
