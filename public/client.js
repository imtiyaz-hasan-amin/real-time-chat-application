$(document).ready(function () {
  $("#username-modal").show();

  let socket;
  let currentUsername = "";

  function initializeSocket() {
    try {
      socket = io();

      socket.on("connect", () => {
        console.log("Connected to server");
        $(".connection-status span:last").text("Connected");
        $(".status-indicator").addClass("connected");
      });

      socket.on("disconnect", () => {
        console.log("Disconnected from server");
        $(".connection-status span:last").text("Disconnected");
        $(".status-indicator").removeClass("connected");
      });

      socket.on("connect_error", (error) => {
        console.error("Connection error:", error);
        addSystemMessage("Connection error. Please refresh the page.");
      });

      setupSocketEvents();
    } catch (error) {
      console.error("Error initializing socket:", error);
      addSystemMessage("Failed to connect to chat server.");
    }
  }

  function setupSocketEvents() {
    socket.on("receive-message", (data) => {
      addMessage(data.username, data.message, "received", data.timestamp);
    });

    socket.on("receive-file", (data) => {
      addFileMessage(data.username, data, false);
    });

    socket.on("user-joined", (username) => {
      addSystemMessage(`${username} joined the chat`);
    });

    socket.on("user-left", (username) => {
      addSystemMessage(`${username} left the chat`);
    });

    socket.on("update-users", (users) => {
      updateUsersList(users);
    });
  }

  $("#join-btn").click(joinChat);
  $("#username-input").keypress(function (e) {
    if (e.which === 13) joinChat();
  });

  function joinChat() {
    currentUsername = $("#username-input").val().trim();
    if (currentUsername) {
      $("#current-username").text(currentUsername);
      $("#username-modal").hide();
      initializeSocket(); // Initialize socket after username is set
      socket.emit("user-joined", currentUsername);
      addSystemMessage("You joined the chat");
    }
  }

  $("#send-btn").click(sendMessage);
  $("#message-input").keypress(function (e) {
    if (e.which === 13 && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  function sendMessage() {
    const message = $("#message-input").val().trim();
    if (message && socket) {
      socket.emit("send-message", { message });
      addMessage(currentUsername, message, "sent");
      $("#message-input").val("");
    }
  }

  $("#file-btn").click(() => $("#attachment-input").click());
  $("#image-btn").click(() => $("#image-input").click());

  $("#attachment-input, #image-input").change(function (e) {
    handleFileUpload(e.target.files[0]);
  });

  const dropZone = $("#file-drop-zone")[0];

  if (dropZone) {
    ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
      dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
      e.preventDefault();
      e.stopPropagation();
    }

    ["dragenter", "dragover"].forEach((eventName) => {
      dropZone.addEventListener(eventName, highlight, false);
    });

    ["dragleave", "drop"].forEach((eventName) => {
      dropZone.addEventListener(eventName, unhighlight, false);
    });

    function highlight() {
      $(dropZone).addClass("drag-over");
    }

    function unhighlight() {
      $(dropZone).removeClass("drag-over");
    }

    dropZone.addEventListener("drop", handleDrop, false);
    dropZone.addEventListener("click", () => $("#file-input").click());
  }

  $("#file-input").change(function (e) {
    handleFileUpload(e.target.files[0]);
  });

  function handleDrop(e) {
    const dt = e.dataTransfer;
    const file = dt.files[0];
    handleFileUpload(file);
  }

  function handleFileUpload(file) {
    if (!file || !socket) return;

    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      alert("File size exceeds 10MB limit");
      return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
      const base64Data = e.target.result.split(",")[1];
      const fileData = {
        name: file.name,
        type: file.type,
        size: file.size,
        data: base64Data,
      };

      socket.emit("send-file", fileData);

      const previewData = {
        name: file.name,
        type: file.type,
        size: file.size,
      };
      addFileMessage(currentUsername, previewData, true);
    };

    reader.readAsDataURL(file);
  }

  function addMessage(username, message, type, timestamp = null) {
    const time =
      timestamp ||
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const messageHtml = `
            <div class="message ${type}">
                <div class="message-header">
                    <span class="message-user">${escapeHtml(username)}</span>
                    <span class="message-time">${time}</span>
                </div>
                <div class="message-text">${escapeHtml(message)}</div>
            </div>
        `;
    $("#chat-messages").append(messageHtml);
    scrollToBottom();
  }
  function addFileMessage(username, fileData, isSent) {
    const time = new Date().toLocaleTimeString();
    const fileSize = formatFileSize(fileData.size);
    const isImage = fileData.type.startsWith("image/");

    const fileHtml = `
            <div class="message ${isSent ? "sent" : "received"}">
                <div class="message-header">
                    <span class="message-user">${username}</span>
                    <span class="message-time">${time}</span>
                </div>
                <div class="file-message">
                    <div class="file-icon">
                        <i class="fas ${isImage ? "fa-image" : "fa-file"}"></i>
                    </div>
                    <div class="file-info">
                        <div class="file-name">${escapeHtml(fileData.name)}</div>
                        <div class="file-size">${fileSize}</div>
                    </div>
                    <a href="${fileData.fileUrl || "#"}" 
                       class="download-btn" 
                       ${fileData.fileUrl ? 'target="_blank"' : ""}
                       download="${fileData.name}">
                        <i class="fas fa-download"></i>
                    </a>
                </div>
            </div>
        `;
    $("#chat-messages").append(fileHtml);
    scrollToBottom();
  }
  function addSystemMessage(message) {
    const systemHtml = `
            <div class="system-message">
                <i class="fas fa-info-circle"></i> ${escapeHtml(message)}
            </div>
        `;
    $("#chat-messages").append(systemHtml);
    scrollToBottom();
  }

  function updateUsersList(users) {
    $("#users-list").empty();
    users.forEach((user) => {
      const userHtml = `<li>${escapeHtml(user)}${user === currentUsername ? " (You)" : ""}</li>`;
      $("#users-list").append(userHtml);
    });
    $("#user-count").text(users.length);
  }

  function scrollToBottom() {
    const chatMessages = $("#chat-messages")[0];
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }

  function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  function escapeHtml(text) {
    if (!text) return "";
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }
});
