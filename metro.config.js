// O servidor (server/) tem dependências próprias e não faz parte do app
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
const serverDir = path.resolve(__dirname, "server").replace(/[/\\]/g, "[/\\\\]");
config.resolver.blockList = [new RegExp(`^${serverDir}[/\\\\].*`)];

module.exports = config;
