# Compressor for Zapier

> **Try Compressor free.** Every account starts with 200 MB of compression and full API access. No credit card needed. [Create a free account](https://app.compressor.app/signup?utm_source=github&utm_medium=readme&utm_campaign=compressor-zapier)

[![Watch the 32-second video: Compressor for Zapier](https://compressor.app/assets/images/videos/zapier-play.jpg)](https://compressor.app/videos/zapier)

The [Compressor](https://compressor.app) integration for Zapier: compress, convert and resize images, video, audio, PDFs and documents inside a Zap.

Overview, examples and recipes: [compressor.app/integrations/zapier](https://compressor.app/integrations/zapier)

## What it offers

| Step | What it does |
|---|---|
| **Compress File** (action) | Takes a file from an earlier step, or a public URL, and returns the compressed file with its sizes and the saving. Optional: compression level, converting images (JPEG, PNG, WebP, AVIF), video (MP4, WebM), audio (MP3, Opus) and documents (PDF), and resizing. |
| **Find Job** (search) | Looks up a job by its ID. |

The connection asks for an API key from [app.compressor.app/api-keys](https://app.compressor.app/api-keys).

Compress File does not wait inside the step: it starts the job with a callback and Zapier continues the step when Compressor calls back. A long video therefore cannot run into the time limit of a Zap step.

## Development

Built with the [Zapier Platform CLI](https://docs.zapier.com/platform/build-cli/overview).

```sh
npm install
npm test             # the steps against a stand-in for the API; no key needed
npm run validate     # Zapier's own checks
```

## Publishing

Once, with the Zapier account that owns the integration:

```sh
npx zapier-platform login
npx zapier-platform register "Compressor"
```

Then, for every version (the number comes from `package.json`):

```sh
npm run push
```

`.zapierapprc`, which `register` writes, ties this folder to the integration; it is not committed.

## License

[MIT](LICENSE)
