
// MediaMongrels WebSocket Demo
// Automatic reconnection added

$(document).ready(function() {

    if (!("WebSocket" in window)) {

        $('#chatLog, input, button, #examples').fadeOut("fast");

        $('<p>WebSockets are not supported by this browser.</p>')
            .appendTo('#container');

    } else {

        connect();
    }

    // Global connection variables
    var socket;
    var reconnectTimer = null;
    var reconnectDelay = 1000;
    var maxReconnectDelay = 5000;
    var manualDisconnect = false;

    function connect() {

        // Prevent duplicate connections
        if (socket &&
            (socket.readyState === WebSocket.OPEN ||
             socket.readyState === WebSocket.CONNECTING)) {
            return;
        }

        var host = "ws://localhost:6123";

        manualDisconnect = false;

        message('<p class="event">Attempting connection...</p>');

        try {

            socket = new WebSocket(host);

            // Connection established
            socket.onopen = function() {

                message('<p class="event">Connected to LabVIEW</p>');

                // Reset reconnect interval
                reconnectDelay = 1000;

                clearTimeout(reconnectTimer);
                reconnectTimer = null;
            };

            // Receive messages
            socket.onmessage = function(msg) {

                message('<p class="message">Received: ' + msg.data);

            };

            // Connection closed
            socket.onclose = function() {

                message('<p class="warning">Connection closed</p>');

                if (!manualDisconnect) {

                    message('<p class="event">Reconnecting...</p>');

                    scheduleReconnect();
                }
            };

            // Connection error
            socket.onerror = function(error) {

                message('<p class="warning">WebSocket connection error</p>');

                // Close failed connection.
                // onclose will trigger reconnection.
                socket.close();
            };

        } catch(exception) {

            message('<p class="warning">Connection error: ' + exception);

            scheduleReconnect();
        }

    }

    // Automatic reconnection
    function scheduleReconnect() {

        if (manualDisconnect || reconnectTimer !== null) {
            return;
        }

        reconnectTimer = setTimeout(function() {

            reconnectTimer = null;

            connect();

            reconnectDelay = Math.min(
                reconnectDelay * 1.5,
                maxReconnectDelay
            );

        }, reconnectDelay);

    }

    // Send a message
    function send() {

        var text = $('#text').val();

        if (text == "") {

            message('<p class="warning">Please enter a message');

            return;
        }

        if (!socket || socket.readyState !== WebSocket.OPEN) {

            message('<p class="warning">Not connected to LabVIEW');

            return;
        }

        socket.send(text);

        message('<p class="event">Sent: ' + text);

        $('#text').val("");

    }

    // Display messages
    function message(msg) {

        $('#chatLog').append(msg + '</p>');

    }

    // Enter key sends message
    $('#text').keypress(function(event) {

        if (event.keyCode == '13') {

            send();

        }

    });

    // Manual disconnect
    $('#disconnect').click(function() {

        manualDisconnect = true;

        clearTimeout(reconnectTimer);
        reconnectTimer = null;

        if (socket) {
            socket.close();
        }

        message('<p class="warning">Manually disconnected</p>');

    });

});
