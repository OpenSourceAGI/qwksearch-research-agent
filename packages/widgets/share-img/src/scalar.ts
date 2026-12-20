export function scalarDocsHtml(specUrl = "/openapi.json"): string {
	return `<!DOCTYPE html>
<html>
<head>
  <title>share-img API</title>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body>
  <script
    id="api-reference"
    data-url="${specUrl}"
  ></script>
  <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
</body>
</html>`;
}
