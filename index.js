"use strict";

const { authorize, check } = require("./lib/api");
const authentication = require("./authentication");
const compress = require("./creates/compress");
const hydrators = require("./hydrators");
const job = require("./searches/job");

module.exports = {
    version: require("./package.json").version,
    platformVersion: require("zapier-platform-core").version,
    // Input reaches the steps as it was entered; they convert what they need.
    flags: { cleanInputData: false },
    authentication,
    beforeRequest: [authorize],
    afterResponse: [check],
    hydrators,
    creates: { [compress.key]: compress },
    searches: { [job.key]: job }
};
