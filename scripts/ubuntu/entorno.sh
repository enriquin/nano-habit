# Rutas y versiones comunes. Lo cargan preparar.sh y compilar.sh.
# Todo queda en ~/nano-build: para desinstalarlo basta con borrar esa carpeta.

export BASE="$HOME/nano-build"
export JAVA_HOME="$BASE/jdk"
export ANDROID_HOME="$BASE/sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export GRADLE_USER_HOME="$BASE/gradle"
export EXPO_NO_TELEMETRY=1

# Sin las rutas de Windows: si no, WSL podría usar el Node o el Java de fuera.
export PATH="$BASE/node/bin:$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:/usr/local/bin:/usr/bin:/bin"

NODE_VERSION=22.23.5
JDK_MAJOR=17
EAS_VERSION=28.5.0

# Las que piden React Native y Expo: revísalas al cambiar de SDK.
ANDROID_PACKAGES=(
  platform-tools
  platforms/android-37.0
  platforms/android-36
  build-tools/37.0.0
  build-tools/36.0.0
  cmake/3.22.1
  ndk/27.1.12297006
)
