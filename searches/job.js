"use strict";

const { BASE, result } = require("../lib/api");

async function perform(z, bundle) {
    const response = await z.request({
        url: `${BASE}/v1/jobs/${encodeURIComponent(String(bundle.inputData.id).trim())}`,
        skipThrowForStatus: true
    });

    // Not found is an empty search result, not an error.
    if (response.status === 404) {
        return [];
    }

    if (response.status >= 400) {
        throw new z.errors.Error((response.data && response.data.message) || `Compressor answered ${response.status}.`, (response.data && response.data.code) || "compressor_error", response.status);
    }

    const job = response.data;

    return [{ ...result(job), error_code: job.error ? job.error.code : null, error_message: job.error ? job.error.message : null }];
}

module.exports = {
    key: "job",
    noun: "Job",
    display: {
        label: "Find Job",
        description: "Looks up a job by its ID: its status, and the download link and sizes once it is finished."
    },
    operation: {
        inputFields: [{ key: "id", label: "Job ID", type: "string", required: true, helpText: "The ID a Compress File step or the API returned." }],
        perform,
        sample: {
            id: "38a8bb5e-7b50-4a22-a0a6-b9602fccb225",
            status: "completed",
            url: "https://api.compressor.app/d/1765712100/38a8bb5e-7b50-4a22-a0a6-b9602fccb225/photo.jpg",
            name: "photo.jpg",
            format: "jpeg",
            mime: "image/jpeg",
            size: 211741,
            original_name: "photo.jpg",
            original_format: "jpeg",
            original_size: 625623,
            saved_bytes: 413882,
            saved_percent: 66.2,
            error_code: null,
            error_message: null
        },
        outputFields: [
            { key: "id", label: "Job ID" },
            { key: "status", label: "Status" },
            { key: "url", label: "Download URL (valid for 2 hours)" },
            { key: "name", label: "File Name" },
            { key: "format", label: "Format" },
            { key: "size", label: "Size (bytes)", type: "integer" },
            { key: "original_size", label: "Original Size (bytes)", type: "integer" },
            { key: "saved_bytes", label: "Saved (bytes)", type: "integer" },
            { key: "saved_percent", label: "Saved (%)", type: "number" },
            { key: "error_code", label: "Error Code" },
            { key: "error_message", label: "Error Message" }
        ]
    }
};
