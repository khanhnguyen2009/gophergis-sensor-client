
cmake_minimum_required(VERSION 3.16)

project(WebSocketServer LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)

# Location of the libwebsockets source and build folders
set(LWS_ROOT "$ENV{HOME}/libwebsockets")
set(LWS_BUILD "${LWS_ROOT}/build")

# Create our C++ server executable
add_executable(server server.cpp)

# Tell C++ where to find libwebsockets.h
target_include_directories(server PRIVATE
    "${LWS_ROOT}/include"
    "${LWS_BUILD}"
)

# Use the shared library we already compiled
target_link_libraries(server PRIVATE
    "${LWS_BUILD}/lib/libwebsockets.dylib"
)

# Tell macOS where to find the library when running
set_target_properties(server PROPERTIES
    BUILD_RPATH "${LWS_BUILD}/lib"
)
