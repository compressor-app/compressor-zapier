"use strict";

const { BASE } = require("./lib/api");

module.exports = {
    type: "custom",
    fields: [
        {
            key: "api_key",
            label: "API Key",
            type: "password",
            required: true,
            helpText: "Create a key at [app.compressor.app/api-keys](https://app.compressor.app/api-keys). API access comes with the Developer and Business plans."
        }
    ],
    // Any request that needs the key will do; this one costs nothing.
    test: {
        url: `${BASE}/v1/account`,
        method: "GET"
    },
    connectionLabel: (z, bundle) => {
        const key = bundle.inputData.key || {};

        return key.name ? `${key.name} (${key.prefix}…)` : "Compressor";
    }
};
