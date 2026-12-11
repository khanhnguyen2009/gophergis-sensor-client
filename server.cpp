#include <libwebsockets.h>
#include <iostream>
#include <string>
#include <cstring>

// Tracking client id
static int nextClientId = 1;

// store information for each connected client
struct ClientData {
  int clientId;
};

// The function is called when a WebSocket event happens 
// For examples, a phone connects to the server
// a phone sends GPS coordinates 
// a disconnection
static int callback_websocket(
  struct lws *wsi, //websocket connection
  enum lws_callback_reasons reason, // what event happened
  void *user, // information about a client's connection
  void *in, // points to the data received from the client
  size_t len //number of bytes received
) {
  switch (reason) {
    // A client connects to the server
    case LWS_CALLBACK_ESTABLISHED: {
        // Access this client's allocated memory
        ClientData *client = static_cast<ClientData*>(user);

        // Assign a unique client ID
        client->clientId = nextClientId;

        // Increase the counter for the next client
        nextClientId++;

        std::cout << "Client " << client->clientId 
                  << " connected!" << std::endl;
        break;
    }

    // A client sends message
    case LWS_CALLBACK_RECEIVE: {
      // access this client's information
      ClientData *client = static_cast<ClientData*>(user);

      // Convert received bytes into a string
      std::string message(
        static_cast<const char*>(in), len
      );

      // Print the client ID and received message
      std::cout << "Client " << client->clientId 
                << " received: " << message << std::endl;
      break;
    }

    // A disconnection from a client
    case LWS_CALLBACK_CLOSED: {
        // access this client's information
        ClientData *client = static_cast<ClientData*>(user);

        // print which client disconnected
        std::cout << "Client " << client->clientId  
                  << " disconnected!" << std::endl;
        break;
    }

    // Ignore other WebSocket events
    default:
      break;
  }

  // Return normally
  return 0;
}

int main() {
  // the WebSocket protocol
  // tells the server the callback to use whenever
  // a WebSocket event happens
  struct lws_protocols protocols[] = {
    {"sensor-protocol", callback_websocket, sizeof(ClientData), 4096},
    {nullptr, nullptr, 0, 0} // the end of the protocol list
  };

  // A configuration stores the settings for the server
  struct lws_context_creation_info info;
  // clear all fields to 0 prevents unitialized values
  // in configuration
  std::memset(&info, 0, sizeof(info));

  // Configure the server
  // try port 8080 is where clients will connect
  info.port = 8080;

  // let the server know which WebSocket protocols to use
  info.protocols = protocols;

  // Create the WebSocket server
  // libwebsocket use the configuration to set up the server
  struct lws_context *context = lws_create_context(&info);

  // check to see if the server was created successfully
  if(context == nullptr) {
    std::cerr << "Failed to create server!" << std::endl;
    return 1;
  }

  // if successfully
  std::cout << "Server listening on port 8080..." << std::endl;

  // Keep the server listening/running
  while (true) {
    // lws_service() processes all nextwork events
    // 100 means let the server know it might
    // wait up to 100 miliseccond to see an event
    // if nothing happens, loop again
    lws_service(context, 100);
  }

  // Free the server resources
  lws_context_destroy(context);

  return 0;
}