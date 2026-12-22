import { WebSocketServer } from "ws";

const port = Number(process.env.PORT || 8081);
const server = new WebSocketServer({ port });

server.on("connection", (socket) => {
    socket.on("message", (message) => socket.send(message));
    socket.send("ok");
});
