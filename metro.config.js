const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Ensure package exports (required by better-auth & @better-auth/expo) resolve cleanly
config.resolver.unstable_enablePackageExports = true;

module.exports = config;
