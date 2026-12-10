"use strict";

const { BASE, failed, result } = require("../lib/api");

const hydrators = require("../hydrators");
const { body } = require("../lib/request");

/** The fields of a finished job, plus the file itself for the steps that follow. */
function finished(z, job) {
    const fields = result(job);

    // The download link of the API lasts two hours. Zapier keeps its own copy,
    // fetched only if a later step uses the file.
    fields.file = job.url ? z.dehydrateFile(hydrators.download, { url: job.url, name: fields.name }) : null;

    return fields;
}

// How long a test in the Zap editor waits for the job, under the 30 seconds a step may run.
const TEST_WAIT = 22000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A test in the Zap editor does not wait for callbacks: it shows whatever this
// function returns. So there the job is started without one and awaited here,
// which gives the editor a real result to map into the next steps.
async function performTest(z, bundle) {
    const started = await z.request({
        method: "POST",
        url: `${BASE}/v1/fetch`,
        body: { ...body(bundle.inputData), async: true }
    });

    const deadline = Date.now() + TEST_WAIT;
    let job = started.data;

    while (job.status !== "completed" && job.status !== "failed" && Date.now() < deadline) {
        await sleep(1000);
        job = (await z.request({ url: `${BASE}/v1/jobs/${job.id}` })).data;
    }

    if (job.status === "failed") {
        throw failed(job, z);
    }

    // A long video is still running: the sample stands in for its fields, so
    // the next steps can be set up. A live run waits as long as it takes.
    if (job.status !== "completed") {
        return { ...module.exports.operation.sample, id: job.id, status: job.status };
    }

    return finished(z, job);
}

// Compressing a video can take minutes, longer than a Zap step may run. So the
// job is started with a callback: the API answers at once, and calls Zapier
// back when the file is ready, which continues the step in performResume.
async function perform(z, bundle) {
    if (bundle.meta && bundle.meta.isLoadingSample) {
        return performTest(z, bundle);
    }

    const response = await z.request({
        method: "POST",
        url: `${BASE}/v1/fetch`,
        body: { ...body(bundle.inputData), webhook: { url: z.generateCallbackUrl() } }
    });

    return { id: response.data.id, status: response.data.status };
}

async function performResume(z, bundle) {
    const job = bundle.cleanedRequest || {};

    if (job.status !== "completed") {
        throw failed(job, z);
    }

    return finished(z, job);
}

module.exports = {
    key: "compress",
    noun: "File",
    display: {
        label: "Compress File",
        description: "Compresses an image, video, audio file, PDF or document, and can convert or resize it on the way."
    },
    operation: {
        inputFields: [
            { key: "file", label: "File", type: "file", required: true, helpText: "The file from an earlier step, or a public URL of it." },
            { key: "level", label: "Compression", choices: { medium: "Medium: best quality", high: "High: balanced (default)", ultra: "Ultra: smallest file" }, required: false, helpText: "How hard to compress." },
            { key: "image_format", label: "Convert Images To", choices: { jpeg: "JPEG", png: "PNG", webp: "WebP", avif: "AVIF" }, required: false, helpText: "Leave empty to keep the format of an image." },
            { key: "width", label: "Width", type: "integer", required: false, helpText: "Resizes images and video to this width in pixels. With only a width or only a height, the other follows from the proportions." },
            { key: "height", label: "Height", type: "integer", required: false },
            { key: "resize_mode", label: "Resize Mode", choices: { auto: "Auto: fit inside, keep proportions (default)", cover: "Cover: fill the size, crop what sticks out", contain: "Contain: fit inside, pad the rest" }, required: false },
            { key: "video_format", label: "Convert Video To", choices: { mp4: "MP4", webm: "WebM" }, required: false },
            { key: "audio_format", label: "Convert Audio To", choices: { mp3: "MP3", opus: "Opus" }, required: false },
            { key: "document_pdf", label: "Convert Documents to PDF", type: "boolean", required: false, helpText: "Turns Word, Excel, PowerPoint and OpenDocument files into a PDF." }
        ],
        perform,
        performResume,
        sample: {
            id: "38a8bb5e-7b50-4a22-a0a6-b9602fccb225",
            status: "completed",
            url: "https://api.compressor.app/d/1765712100/38a8bb5e-7b50-4a22-a0a6-b9602fccb225/photo.jpg",
            file: "SAMPLE FILE",
            name: "photo.jpg",
            format: "jpeg",
            mime: "image/jpeg",
            size: 211741,
            original_name: "photo.jpg",
            original_format: "jpeg",
            original_size: 625623,
            saved_bytes: 413882,
            saved_percent: 66.2
        },
        outputFields: [
            { key: "id", label: "Job ID" },
            { key: "status", label: "Status" },
            { key: "url", label: "Download URL (valid for 2 hours)" },
            { key: "file", label: "File", type: "file" },
            { key: "name", label: "File Name" },
            { key: "format", label: "Format" },
            { key: "mime", label: "MIME Type" },
            { key: "size", label: "Size (bytes)", type: "integer" },
            { key: "original_name", label: "Original File Name" },
            { key: "original_format", label: "Original Format" },
            { key: "original_size", label: "Original Size (bytes)", type: "integer" },
            { key: "saved_bytes", label: "Saved (bytes)", type: "integer" },
            { key: "saved_percent", label: "Saved (%)", type: "number" }
        ]
    }
};
