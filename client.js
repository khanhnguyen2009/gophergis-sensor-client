// Store WebSocket connection
let ws = null;

// Get HTML elements using their IDs
const serverAddress = document.getElementById("serverAddress");
// get the server address from the website URL
const urlParams = new URLSearchParams(window.location.search);
const tunnelAddress = urlParams.get("server");
// Automatically fill in the server address if provided
if (tunnelAddress) {
  serverAddress.value = tunnelAddress;
}

const connectButton = document.getElementById("connectButton");
const connectionStatus = document.getElementById("status");
const disconnectButton = document.getElementById("disconnectButton");
const messageInput = document.getElementById("message");
const sendButton = document.getElementById("sendButton");
const startGPSButton = document.getElementById("startGPSButton");
const stopGPSButton = document.getElementById("stopGPSButton");
const gpsStatus = document.getElementById("gpsStatus");
const actualGPSStatus = document.getElementById("actualGPSStatus");
const accelerometerStatus = document.getElementById("accelerometerStatus");
const gyroscopeStatus = document.getElementById("gyroscopeStatus");

// when client clicks Connect
connectButton.onclick = () => {
  // Prevent duplicate connections
  if (ws && ws.readyState !== WebSocket.CLOSED) {
    return;
  }

  // Connect to the server
  ws = new WebSocket (
    serverAddress.value,
    "sensor-protocol"
  );

  connectionStatus.textContent = "Connecting..."

  // Connection succeeds
  ws.onopen = () => {
    connectionStatus.textContent = "Connected!";
    console.log("Connected!");
  };

  // Connection error
  ws.onerror = (error) => {
    connectionStatus.textContent = "Connection error!";
    console.log("Connection error:", error);
  };

  // Connection closes
  ws.onclose = () => {
    connectionStatus.textContent = "Disconnected";
    console.log("Disconnected!");

    // Stop sending GPS data
    stopGPSSimulation();
    stopActualGPS();
    stopAccelerometer();
    stopGyroscope();
  };
};

// when client clicks Disconnect
disconnectButton.onclick = () => {
  // Check if the WebSocket connection is open
  if (ws && ws.readyState === WebSocket.OPEN) {
    // Close the connection
    ws.close();
  }
};

// when client clicks Send Message
sendButton.onclick = () => {
  // Check if the connection is open
  if (ws && ws.readyState === WebSocket.OPEN) {
    // Get the message entered by the client
    const message = messageInput.value;
    // Prevent from sending empty messages
    if (message.trim() === "") {
      return;
    }
    // Send the message to the server
    ws.send(message);
    // Clear the input box after sending
    messageInput.value = "";
  } else {
    console.log("Server is not connected!")
  }
};

// Store the GPS simulation timer ID
let gpsInterval = null;

// Mockup GPS coordinates
let latitude = 44.97;
let longitude = -93.23;

// When user clicks startGPS button
startGPSButton.onclick = () => {
  // Make sure the server is connected
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    gpsStatus.textContent = "Connect to the server first!";
    return;
  }

  // Prevent too many timer ID
  if (gpsInterval !== null) {
    return;
  }

  gpsStatus.textContent = "GPS simulation running...";

  // Run this every 1000 miliseconds (1 sec)
  gpsInterval = setInterval(() => {
    // Create a GPS data object
    const gpsData = {
      type:"gps",
      latitude: latitude,
      longitude: longitude
    };

    // Convert the object to JSON, and send it
    ws.send(JSON.stringify(gpsData));

    // Change coordinates 
    latitude += 0.0001;
    longitude += 0.0001;
  }, 1000);
};

function stopGPSSimulation() {
  // Stop the timer if it is running
  if (gpsInterval !== null) {
    clearInterval(gpsInterval);
    gpsInterval = null;
  }

  gpsStatus.textContent = "GPS Simulation stopped";
}

// When user click stopGPS button
stopGPSButton.onclick = stopGPSSimulation;

//-------------------------------------
// Actual GPS timer id
let gpsWatchId = null;

function startActualGPS() {
  // Check if the WebSocket is connected
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    alert("Please connect to the server first!");
    return;
  }

  // Prevent starting GPS multiple times
  if (gpsWatchId !== null) {
    return;
  }

  // Check if the browser supports Geolocation
  if (!navigator.geolocation) {
    alert("Geolocation is not supported!");
    return;
  }

  gpsWatchId = navigator.geolocation.watchPosition(
    function(position) {
      // get actual GPS coordinates
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      // update the website to see if GPS is running
      actualGPSStatus.textContent = "Actual GPS is running";

      // a GPS data object
      const gpsData = {
        type: "gps",
        latitude: latitude,
        longitude: longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp
      }

      // send GPS data to the WebSocket server
      // need to check the connection again cuz the client 
      // might disconnect while watchPosition() is still running
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(gpsData));
      }

      console.log(latitude, longitude);
    },

    function(error) {
      console.log("GPS error:", error.message);

      // update the website
      actualGPSStatus.textContent = "GPS error: " + error.message;
    }
  )
}

function stopActualGPS() {
  // check if GPS tracking is running
  if (gpsWatchId !== null) {
    // Stop watching the device's location
    navigator.geolocation.clearWatch(gpsWatchId);

    // reset the GPS watcher ID
    gpsWatchId = null;
  }

  // update the website
  actualGPSStatus.textContent = "Actual GPS stopped";
}
//--------------------------------------------------

//--------------------------------------------------
// Unlike GPS, accelerometer reading can arrive so many times (dozen) per second.
// Track whether the accelerometer is running
let accelerometerRunning = false;

// track the last time accelerometer data was sent
let lastAccelerometerTime = 0;

async function startAccelerometer() {
  // Check if the WebSocket is connected
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    alert("Please connect to the server first");
    return;
  }

  // prevent starting accelerometer multiple times
  if (accelerometerRunning) {
    return;
  }

  // Check if the browser supports motion sensors API
  if (typeof DeviceMotionEvent === "undefined") {
    alert("Motion sensors are not supported");
    return;
  }

  // check whether the browser provides a permission request function
  if (typeof DeviceMotionEvent.requestPermission === "function") {

    try {
      // request permission and wait for the user's answer
      const permission = await DeviceMotionEvent.requestPermission();

      // stop if permission is denied
      if (permission !== "granted") {
        alert("Accelerometer permission denied");
        return;
      }

    } catch (error) {
      // handle permission request errors
      console.log("Permission error:", error);
      return;
    }
  }

  // check if WebSocket is still connected 
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    return;
  }

  // check again to prevent duplicates
  if (accelerometerRunning) {
    return;
  }

  // start listening for motion sensor data
  window.addEventListener("devicemotion", handleAccelerometer);
  accelerometerRunning = true;
  accelerometerStatus.textContent = "Accelerometer is running";
}

// helper function to calculate the accelerometer values
function handleAccelerometer(event) {
  // get acceleration without gravity
  const acceleration = event.acceleration;

  // check if acceleration data is available
  if (!acceleration ||
      acceleration.x === null ||
      acceleration.y === null ||
      acceleration.z === null) {
    return;
  }

  // get acceleration values
  const x = acceleration.x;
  const y = acceleration.y;
  const z = acceleration.z;

  // get the current time in milliseconds
  const currentTime = Date.now();

  // Since the API sends alot data, limit to 10 messages per second
  if (currentTime - lastAccelerometerTime < 100) {
    return;
  }

  console.log(x, y, z);

  lastAccelerometerTime = currentTime;

  // An accelerometer object
  const accelerometerData = {
    type: "accelerometer",
    x: x,
    y: y,
    z: z,
    timestamp: currentTime
  };

  // Send the date to the server
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(accelerometerData));
  }
}

function stopAccelerometer() {
  // stop listening for motion sensor data
  window.removeEventListener("devicemotion", handleAccelerometer);

  // reset accelerometer variables
  accelerometerRunning = false;
  lastAccelerometerTime = 0;

  // update the status
  accelerometerStatus.textContent = "Accelerometer stopped";
}
//--------------------------------------------------

//--------------------------------------------------
// track whether the gyroscope is running
let gyroscopeRunning = false;

// track the last time gyroscope data was sent
let lastGyroscopeTime = 0;

async function startGyroscope() {
  // check whether the WebSocket is connected
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    alert("Please connect to the server first");
    return;
  }

  // Prevent starting the gyroscope twice
  if (gyroscopeRunning) {
    return;
  }

  // check if the browser supports the motion API
  if (typeof DeviceMotionEvent === "undefined") {
    alert("Motion sensors are not supported");
    return;
  }

  // checkl if manual permission is supported
  if (typeof DeviceMotionEvent.requestPermission === "function") {

    try {
      // request permission and wait for the answer
      const permission = await DeviceMotionEvent.requestPermission();

      // stop if permission is denied
      if (permission !== "granted") {
        alert("Gyroscope permission denied");
        return;
      }
    } catch (error) {
      console.log("Permission error:", error);
      return;
    }
  }

  // check if the WebSocket is still connected
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    return;
  }

  // prevent duplicates starts after waiting
  if (gyroscopeRunning) {
    return;
  }

  // start listening for motion sensor data
  window.addEventListener("devicemotion", handleGyroscope);
  gyroscopeRunning = true;
  gyroscopeStatus.textContent = "Gyroscope is running";
}

function handleGyroscope(event) {
  // get rotation rate from the motion sensor
  const rotationRate = event.rotationRate;

  // check if rotation data is available
  if (!rotationRate || 
      rotationRate.alpha === null ||
      rotationRate.beta === null ||
      rotationRate.gamma === null) {
    return;
  }

  // get rotation values
  const alpha = rotationRate.alpha;
  const beta = rotationRate.beta;
  const gamma = rotationRate.gamma;

  // get the current time in milliseconds
  const currentTime = Date.now();

  // send 10 messages per 10 second
  if (currentTime - lastGyroscopeTime < 100) {
    return;
  }

  console.log(alpha, beta, gamma);
  lastGyroscopeTime = currentTime;

  // an gyroscope data object
  const gyroscopeData = {
    type: "gyroscope",
    alpha: alpha,
    beta: beta,
    gamma: gamma,
    timestamp: currentTime
  };

  // send data if WebSocket is connected
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(gyroscopeData));
  }
}

function stopGyroscope() {
  // stop listening for gyroscope data
  window.removeEventListener("devicemotion", handleGyroscope);

  // mark the gyroscope as stopped
  gyroscopeRunning = false;

  // reset the timer
  lastGyroscopeTime = 0;

  // update the website status
  gyroscopeStatus.textContent = "Gyroscope stopped";
}

