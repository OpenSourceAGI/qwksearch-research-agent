export const DEFAULT_PORT = 3456;

export function openApiSpec(port = DEFAULT_PORT) {
	return {
		openapi: "3.0.3",
		info: {
			title: "share-img API",
			version: "1.0.2",
			description:
				"Anonymous Imgur upload by URL, local file, or folder. JPEG is converted to PNG. Uploads are public and cannot be deleted with this API. Credentials come from IMGUR_CLIENT_ID and IMGUR_CLIENT_SECRET when set.",
		},
		servers: [
			{
				url: `http://127.0.0.1:${port}`,
				description: "Local demo server",
			},
		],
		paths: {
			"/health": {
				get: {
					summary: "Health check",
					operationId: "health",
					responses: {
						"200": {
							description: "The API is running",
							content: {
								"application/json": {
									schema: {
										type: "object",
										properties: {
											ok: { type: "boolean" },
										},
									},
								},
							},
						},
					},
				},
			},
			"/v1/upload": {
				post: {
					summary: "Upload images",
					description:
						"Upload one or more images by URL, data URL, local file path, or folder. Same retry, fallback, and JPEG-to-PNG rules as the share-img CLI. File and folder paths are read on the machine running this demo server.",
					operationId: "uploadImages",
					requestBody: {
						required: true,
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										input: {
											type: "string",
											description: "A single URL, data URL, file path, or folder",
											example: "https://example.com/a.png",
										},
										inputs: {
											type: "array",
											items: { type: "string" },
											description: "Several URLs, files, or folders, uploaded one at a time",
											example: ["https://example.com/a.png", "https://example.com/b.jpg"],
										},
									},
								},
							},
						},
					},
					responses: {
						"200": {
							description: "Every image uploaded",
							content: {
								"application/json": {
									schema: { $ref: "#/components/schemas/UploadResponse" },
								},
							},
						},
						"400": {
							description: "The request body is missing inputs",
							content: {
								"application/json": {
									schema: { $ref: "#/components/schemas/ErrorResponse" },
								},
							},
						},
						"502": {
							description: "At least one upload failed",
							content: {
								"application/json": {
									schema: { $ref: "#/components/schemas/UploadResponse" },
								},
							},
						},
					},
				},
			},
		},
		components: {
			schemas: {
				UploadResult: {
					type: "object",
					required: ["input"],
					properties: {
						input: { type: "string" },
						imgur: { type: "string" },
						error: { type: "string" },
					},
				},
				UploadResponse: {
					type: "object",
					required: ["results"],
					properties: {
						results: {
							type: "array",
							items: { $ref: "#/components/schemas/UploadResult" },
						},
					},
				},
				ErrorResponse: {
					type: "object",
					required: ["error"],
					properties: {
						error: { type: "string" },
					},
				},
			},
		},
	};
}
