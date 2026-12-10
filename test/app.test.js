"use strict";

const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, beforeEach, test } = require("node:test");

// A stand-in for the Compressor API. Set before the app is loaded: it reads the address once.
let requests = [];
let answer = () => ({ status: 200, body: {} });

const server = http.createServer((req, res) => {
    let raw = "";

    req.on("data", (part) => (raw += part));
    req.on("end", () => {
        const request = { method: req.method, path: req.url, headers: req.headers, body: raw ? JSON.parse(raw) : null };

        requests.push(request);

        const { status, body, headers } = answer(request);

        res.writeHead(status, { "Content-Type": "application/json", ...headers });
        res.end(typeof body === "string" ? body : JSON.stringify(body));
    });
});

let App;
let appTester;
const bundle = (inputData = {}, more = {}) => ({ authData: { api_key: "key_test" }, inputData, ...more });

const JOB = {
    id: "38a8bb5e-7b50-4a22-a0a6-b9602fccb225",
    status: "completed",
    url: "https://api.compressor.app/d/1/38a8/photo.webp",
    input: { name: "photo.jpg", type: "image", format: "jpeg", mime: "image/jpeg", size: 1000, sha1: "a" },
    output: { name: "photo.webp", type: "image", format: "webp", mime: "image/webp", size: 250, sha1: "b" }
};

before(async () => {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    process.env.COMPRESSOR_API_URL = `http://127.0.0.1:${server.address().port}`;

    const zapier = require("zapier-platform-core");

    App = require("../index");
    appTester = zapier.createAppTester(App);
    zapier.tools.env.inject();
});

after(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
    requests = [];
    answer = () => ({ status: 200, body: {} });
});

test("the connection is tested with the key as a bearer token, and named after the key", async () => {
    answer = () => ({ status: 200, body: { id: "r1", account: { id: "h1XcZFhCJT" }, key: { name: "Zapier", prefix: "key_abc" }, quota: {} } });

    const account = await appTester(App.authentication.test, bundle());

    assert.equal(requests[0].path, "/v1/account");
    assert.equal(requests[0].headers.authorization, "Bearer key_test");
    assert.equal(requests[0].headers["user-agent"], "compressor-zapier");
    assert.equal(await appTester(App.authentication.connectionLabel, bundle(account)), "Zapier (key_abc…)");
});

test("a wrong key asks the user to reconnect", async () => {
    answer = () => ({ status: 401, body: { success: false, code: "invalid_api_key", message: "The API key is not valid." } });

    await assert.rejects(appTester(App.authentication.test, bundle()), /The API key is not valid/);
});

test("Compress File starts a job with a callback, sending only what was set", async () => {
    answer = () => ({ status: 202, body: { id: JOB.id, status: "enqueued" } });

    const started = await appTester(App.creates.compress.operation.perform, bundle({ file: "https://example.com/photo.jpg" }));

    assert.deepEqual(started, { id: JOB.id, status: "enqueued" });
    assert.equal(requests[0].method, "POST");
    assert.equal(requests[0].path, "/v1/fetch");
    assert.deepEqual(Object.keys(requests[0].body).sort(), ["url", "webhook"]);
    assert.equal(requests[0].body.url, "https://example.com/photo.jpg");
    assert.match(requests[0].body.webhook.url, /^https?:\/\//);
});

test("a test in the Zap editor waits for the job and shows the real result", async () => {
    let polls = 0;

    answer = (request) => {
        if (request.method === "POST") {
            return { status: 202, body: { id: JOB.id, status: "enqueued" } };
        }

        return { status: 200, body: ++polls < 2 ? { id: JOB.id, status: "processing" } : JOB };
    };

    const result = await appTester(App.creates.compress.operation.perform, bundle({ file: "https://example.com/photo.jpg" }, { meta: { isLoadingSample: true } }));

    // No callback here: the editor would not wait for it.
    assert.deepEqual(requests[0].body, { url: "https://example.com/photo.jpg", async: true });
    assert.equal(requests.at(-1).path, `/v1/jobs/${JOB.id}`);
    assert.equal(result.status, "completed");
    assert.equal(result.saved_percent, 75);
    assert.match(result.file, /^hydrate/);
});

test("a test in the Zap editor fails with the reason when the job fails", async () => {
    answer = (request) => (request.method === "POST" ? { status: 202, body: { id: JOB.id, status: "enqueued" } } : { status: 200, body: { id: JOB.id, status: "failed", error: { code: "unsupported_format", message: "x" } } });

    await assert.rejects(appTester(App.creates.compress.operation.perform, bundle({ file: "u" }, { meta: { isLoadingSample: true } })), /does not support this file format/);
});

test("the options of the step become the options of the API", async () => {
    const { body } = require("../lib/request");

    assert.deepEqual(body({ file: "u", level: "ultra", image_format: "webp", width: "800", resize_mode: "cover", video_format: "webm", audio_format: "opus", document_pdf: true }), {
        url: "u",
        image: { compression: "ultra", output: { format: "webp" }, resize: { mode: "cover", width: 800 } },
        video: { compression: "ultra", resize: { mode: "contain", width: 800 }, output: { format: "webm" } },
        audio: { compression: "ultra", output: { format: "opus" } },
        document: { compression: "ultra", output: { format: "pdf" } }
    });

    assert.deepEqual(body({ file: "u", width: "", height: 300, document_pdf: false }), {
        url: "u",
        image: { resize: { mode: "auto", height: 300 } },
        video: { resize: { mode: "auto", height: 300 } }
    });
});

test("the callback of a finished job gives the step its fields and the file", async () => {
    const result = await appTester(App.creates.compress.operation.performResume, bundle({}, { cleanedRequest: JOB }));

    assert.deepEqual(
        { ...result, file: undefined },
        { id: JOB.id, status: "completed", url: JOB.url, file: undefined, name: "photo.webp", format: "webp", mime: "image/webp", size: 250, original_name: "photo.jpg", original_format: "jpeg", original_size: 1000, saved_bytes: 750, saved_percent: 75 }
    );
    // A pointer Zapier resolves when a later step uses the file.
    assert.match(result.file, /^hydrate\|\|\|/);
    assert.match(result.file, /photo\.webp/);
});

test("the callback of a failed job fails the step with the reason", async () => {
    const job = { id: JOB.id, status: "failed", error: { code: "unsupported_format", message: "x" } };

    await assert.rejects(appTester(App.creates.compress.operation.performResume, bundle({}, { cleanedRequest: job })), /does not support this file format/);
});

test("errors of the API read as something to act on", async () => {
    answer = () => ({ status: 402, body: { success: false, code: "quota_exceeded", message: "Quota exceeded" } });
    await assert.rejects(appTester(App.creates.compress.operation.perform, bundle({ file: "u" })), /quota of your Compressor account is used up/);

    answer = () => ({ status: 400, body: { success: false, code: "something_new", message: "A message of the API." } });
    await assert.rejects(appTester(App.creates.compress.operation.perform, bundle({ file: "u" })), /A message of the API\./);

    answer = () => ({ status: 429, body: { success: false, code: "rate_limited", message: "Slow down" }, headers: { "Retry-After": "7" } });
    await assert.rejects(appTester(App.creates.compress.operation.perform, bundle({ file: "u" })), (err) => err.name === "ThrottledError");
});

test("Find Job returns the job, or nothing when there is none", async () => {
    answer = () => ({ status: 200, body: JOB });

    const found = await appTester(App.searches.job.operation.perform, bundle({ id: ` ${JOB.id} ` }));

    assert.equal(requests[0].path, `/v1/jobs/${JOB.id}`);
    assert.equal(found.length, 1);
    assert.equal(found[0].saved_percent, 75);
    assert.equal(found[0].error_code, null);

    answer = () => ({ status: 404, body: { success: false, code: "job_not_found", message: "No such job" } });
    assert.deepEqual(await appTester(App.searches.job.operation.perform, bundle({ id: "nope" })), []);

    answer = () => ({ status: 200, body: { id: JOB.id, status: "failed", error: { code: "processing_failed", message: "Damaged" } } });
    assert.equal((await appTester(App.searches.job.operation.perform, bundle({ id: JOB.id })))[0].error_message, "Damaged");
});

test("the samples have every field the step lists", () => {
    for (const step of [App.creates.compress, App.searches.job]) {
        for (const field of step.operation.outputFields) {
            assert.ok(field.key in step.operation.sample, `${step.key}: ${field.key}`);
        }
    }
});
