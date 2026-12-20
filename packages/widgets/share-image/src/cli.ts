import { spawn } from "node:child_process";

import { uploadInputs } from "./upload.js";
import type { UploadResult } from "./types.js";

export const USAGE = `Usage:
  share-image [--json] <url|file|folder> [...]
  share-image [--json] '["<url|file|folder>", ...]'

Folders are searched for images, including in subfolders. Hidden files and
folders and symlinks are skipped. Uploads are public and can't be deleted.

Images upload one at a time. Progress such as "[2/5] Uploading photos/b.jpg"
goes to stderr, so stdout stays safe to pipe.

Uploads that fail with a timeout, a network error, rate limiting (429) or a
server error (5xx) are retried up to 3 more times, one at a time, waiting
longer before each round (2s, then 4s, then 8s).

Prints one "<url or file path><TAB><imgur url>" line per image as soon as that
image is done, so an image that needed a retry is printed after the others.
A failed upload prints "<url or file path><TAB>ERROR: <reason>" and the exit code is 1.

The Imgur links, and nothing else, are also copied to the clipboard, one per line.

Options:
  --json      Print a JSON array of {"input", "imgur"} or {"input", "error"}
  -h, --help  Show this help

Environment:
  IMGUR_CLIENT_ID      Imgur API client ID (defaults to a built-in shared ID)
  IMGUR_CLIENT_SECRET  Imgur API client secret (defaults to a built-in shared secret)`;

// Tried in order until one works. Linux varies by display server, so wl-copy fails over to xclip.
const CLIPBOARD_COMMANDS: Record<string, string[][]> = {
	darwin: [["pbcopy"]],
	win32: [["clip"]],
};
const DEFAULT_CLIPBOARD_COMMANDS = [["wl-copy"], ["xclip", "-selection", "clipboard"]];
const CLIPBOARD_TIMEOUT_MS = 5_000;

function progress(message: string): void {
	console.error(message);
}

function pipeToCommand([command, ...args]: string[], text: string): Promise<boolean> {
	return new Promise(resolve => {
		const child = spawn(command, args, {
			stdio: ["pipe", "ignore", "ignore"],
			timeout: CLIPBOARD_TIMEOUT_MS,
		});
		child.on("error", () => resolve(false));
		child.on("close", code => resolve(code === 0));
		// A missing or crashing command closes the pipe, which "error" and "close" already report.
		child.stdin?.on("error", () => {});
		child.stdin?.end(text);
	});
}

async function copyToClipboard(text: string): Promise<boolean> {
	for (const command of CLIPBOARD_COMMANDS[process.platform] ?? DEFAULT_CLIPBOARD_COMMANDS) {
		if (await pipeToCommand(command, text)) {
			return true;
		}
	}
	return false;
}

class UsageError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "UsageError";
	}
}

function usageError(message: string): never {
	console.error(`${message}\n\n${USAGE}`);
	process.exit(2);
}

export function parseArgs(argv: string[]): { inputs: string[]; json: boolean } {
	const inputs: string[] = [];
	let json = false;

	for (const arg of argv) {
		if (arg === "-h" || arg === "--help") {
			console.log(USAGE);
			process.exit(0);
		} else if (arg === "--json") {
			json = true;
		} else if (arg.startsWith("-")) {
			usageError(`Unknown option: ${arg}`);
		} else if (arg.trimStart().startsWith("[")) {
			let urls: unknown;
			try {
				urls = JSON.parse(arg);
			} catch (error) {
				usageError(`Invalid JSON array: ${error instanceof Error ? error.message : String(error)}`);
			}
			if (!Array.isArray(urls) || !urls.every(url => typeof url === "string")) {
				usageError("JSON array must contain only URL strings");
			}
			inputs.push(...urls);
		} else {
			inputs.push(arg);
		}
	}

	if (inputs.length === 0) {
		usageError("No image URLs, files or folders given");
	}
	return { inputs, json };
}

export async function runCli(argv: string[]): Promise<void> {
	const { inputs, json } = parseArgs(argv);
	const results = await uploadInputs(inputs, ({ input, imgur, error }: UploadResult) => {
		if (!json) {
			console.log(`${input}\t${imgur ?? `ERROR: ${error}`}`);
		}
	}, progress);

	if (json) {
		console.log(JSON.stringify(results, null, 2));
	}

	const failed = results.filter(result => result.error).length;
	progress(`Done: ${results.length - failed} uploaded, ${failed} failed`);

	// Status goes to stderr so stdout stays safe to parse. The exit code only reports uploads.
	const links = results.flatMap(result => result.imgur ?? []);
	if (links.length > 0) {
		console.error((await copyToClipboard(links.join("\n"))) ? "Copied to clipboard" : "Couldn't copy to clipboard");
	}

	process.exitCode = results.some(result => result.error) ? 1 : 0;
}

export { UsageError };
