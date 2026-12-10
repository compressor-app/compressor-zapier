"use strict";

const number = (value) => (value === undefined || value === null || value === "" ? undefined : Number(value));

/** The body of POST /v1/fetch for what the step was given. Only what was set is sent. */
function body(input) {
    const request = { url: input.file };
    const level = input.level || undefined;
    const width = number(input.width);
    const height = number(input.height);

    const image = {};
    const video = {};
    const audio = {};
    const document = {};

    if (level) {
        image.compression = video.compression = audio.compression = document.compression = level;
    }

    if (input.image_format) {
        image.output = { format: input.image_format };
    }

    if (width || height) {
        const resize = { mode: input.resize_mode || "auto" };

        if (width) {
            resize.width = width;
        }

        if (height) {
            resize.height = height;
        }

        image.resize = resize;
        // A video cannot be cropped to fill ("cover" is for images): it is fitted instead.
        video.resize = { ...resize, mode: resize.mode === "cover" ? "contain" : resize.mode };
    }

    if (input.video_format) {
        video.output = { format: input.video_format };
    }

    if (input.audio_format) {
        audio.output = { format: input.audio_format };
    }

    if (input.document_pdf) {
        document.output = { format: "pdf" };
    }

    for (const [name, options] of Object.entries({ image, video, audio, document })) {
        if (Object.keys(options).length > 0) {
            request[name] = options;
        }
    }

    return request;
}

module.exports = { body };
