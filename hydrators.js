"use strict";

// Fetches a result and hands it to Zapier's file store. Runs only when a later
// step of the Zap uses the file.
async function download(z, bundle) {
    const response = await z.request({ url: bundle.inputData.url, raw: true });

    return z.stashFile(response, response.headers.get("content-length") || undefined, bundle.inputData.name || undefined, response.headers.get("content-type") || undefined);
}

module.exports = { download };
