// Let CMake shorten generated React Native object paths before Ninja's Windows limit.
const { withAppBuildGradle } = require("expo/config-plugins");

module.exports = (config) =>
  withAppBuildGradle(config, (result) => {
    const gradle = result.modResults;
    if (!gradle.contents.includes("CMAKE_OBJECT_PATH_MAX")) {
      gradle.contents += `
if (System.getProperty("os.name").startsWith("Windows")) {
  android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=240"
}
`;
    }
    return result;
  });
