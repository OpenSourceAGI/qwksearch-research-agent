export type UploadItem = {
	input: string;
	isFile?: boolean;
	error?: string;
};

export type UploadResult = {
	input: string;
	imgur?: string;
	error?: string;
};

export type ProgressFn = (message: string) => void;
