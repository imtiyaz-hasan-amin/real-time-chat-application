const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const path = require("path");
const fs = require("fs");

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

app.use(express.static("public"));
app.use("/uploads", express.static("uploads"));

app.use(
  "/socket.io",
  express.static(
    path.join(__dirname, "node_modules", "socket.io", "client-dist"),
  ),
);

const users = {};

io.on("connection", (socket) => {
  console.log("New user connected:", socket.id);

  socket.on("user-joined", (username) => {
    users[socket.id] = username;
    socket.broadcast.emit("user-joined", username);
    io.emit("update-users", Object.values(users));
  });

  socket.on("send-message", (data) => {
    socket.broadcast.emit("receive-message", {
      username: users[socket.id],
      message: data.message,
      timestamp: new Date().toLocaleTimeString(),
    });
  });

  socket.on("send-file", (fileData) => {
    const fileName = `file_${Date.now()}_${fileData.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const filePath = path.join(uploadsDir, fileName);

    const fileBuffer = Buffer.from(fileData.data, "base64");

    fs.writeFile(filePath, fileBuffer, (err) => {
      if (err) {
        console.error("Error saving file:", err);
        return;
      }

      socket.broadcast.emit("receive-file", {
        username: users[socket.id],
        fileName: fileData.name,
        fileUrl: `/uploads/${fileName}`,
        fileType: fileData.type,
        fileSize: fileData.size,
        timestamp: new Date().toLocaleTimeString(),
      });
    });
  });

  socket.on("disconnect", () => {
    const username = users[socket.id];
    if (username) {
      delete users[socket.id];
      socket.broadcast.emit("user-left", username);
      io.emit("update-users", Object.values(users));
    }
    console.log("User disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(
    `Socket.io client available at: http://localhost:${PORT}/socket.io/socket.io.js`,
  );
});
