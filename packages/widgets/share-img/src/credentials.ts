// Imgur credentials come from the environment when set. The built-in values stay
// in source so the CLI still works without an account; callers should override
// them with IMGUR_CLIENT_ID and IMGUR_CLIENT_SECRET for regular use.

const BUILTIN_CLIENT_ID = "9b0aa5cb5d65843";
const BUILTIN_CLIENT_SECRET = "97851ab8356b4994619acc566d854529b0ca640f";

export function getImgurClientId(): string {
	return process.env.IMGUR_CLIENT_ID || BUILTIN_CLIENT_ID;
}

export function getImgurClientSecret(): string {
	return process.env.IMGUR_CLIENT_SECRET || BUILTIN_CLIENT_SECRET;
}
