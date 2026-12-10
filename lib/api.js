"use strict";

const BASE = process.env.COMPRESSOR_API_URL || "https://api.compressor.app";

const MESSAGES = {
    quota_exceeded: "The quota of your Compressor account is used up. Upgrade at https://app.compressor.app/billing/plans",
    api_access_not_included: "Your Compressor plan does not include API access. Upgrade at https://app.compressor.app/billing/plans",
    file_too_large: "The file is larger than your Compressor plan allows.",
    unsupported_format: "Compressor does not support this file format, or the file is damaged.",
    invalid_url: "Compressor could not download the file: the URL is not public."
};

/** The API key goes along as a bearer token. */
function authorize(request, z, bundle) {
    if (bundle.authData && bundle.authData.api_key) {
        request.headers.Authorization = `Bearer ${bundle.authData.api_key}`;
    }

    // Lower case: that is the key Zapier fills in by default.
    request.headers["user-agent"] = "compressor-zapier";

    return request;
}

/** Turns an error answer of the API into a message a Zap owner can act on. */
function check(response, z) {
    // A request that reads the status itself (Find Job, for "not found").
    if (response.status < 400 || (response.request && response.request.skipThrowForStatus)) {
        return response;
    }

    const data = response.data || {};
    const code = data.code || (data.error && data.error.code);
    const message = MESSAGES[code] || data.message || (data.error && data.error.message) || `Compressor answered ${response.status}.`;

    if (response.status === 401 || response.status === 403 && code !== "api_access_not_included") {
        throw new z.errors.RefreshAuthError(message);
    }

    // Too many requests: Zapier tries again later.
    if (response.status === 429) {
        throw new z.errors.ThrottledError(message, Number(response.getHeader("retry-after")) || 60);
    }

    throw new z.errors.Error(message, code || "compressor_error", response.status);
}

/** A failed job as an error, with the reason the API gave. */
function failed(job, z) {
    const error = job.error || {};

    return new z.errors.Error(MESSAGES[error.code] || error.message || "Compressor could not process the file.", error.code || "processing_failed", 422);
}

/** A finished job as the flat list of fields a Zap step shows. */
function result(job) {
    const input = job.input || {};
    const output = job.output || {};
    const saved = typeof input.size === "number" && typeof output.size === "number" ? input.size - output.size : null;

    return {
        id: job.id,
        status: job.status,
        url: job.url || null,
        name: output.name || null,
        format: output.format || null,
        mime: output.mime || null,
        size: typeof output.size === "number" ? output.size : null,
        original_name: input.name || null,
        original_format: input.format || null,
        original_size: typeof input.size === "number" ? input.size : null,
        saved_bytes: saved,
        saved_percent: saved !== null && input.size > 0 ? Math.round((saved / input.size) * 1000) / 10 : null
    };
}

module.exports = { BASE, authorize, check, failed, result };
