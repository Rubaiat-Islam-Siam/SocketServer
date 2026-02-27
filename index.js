import express from 'express'
import dotenv from 'dotenv'
import http from 'http'
import { Server } from 'socket.io'
import axios from 'axios'

const app = express()
app.use(express.json())
const server = http.createServer(app)

dotenv.config()

const io = new Server(server, {
    cors: {
        origin: process.env.NEXT_BASE_URL,
    }
})

io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`)
    
    socket.on('identity', async (userId) => {
        console.log(`Identity received: userId=${userId}, socketId=${socket.id}`)
        await axios.post(`${process.env.NEXT_BASE_URL}/api/socket/connect`, {
            userId,
            socketId: socket.id
        })
    });

    socket.on('update-location', async ({ userId, latitude, longitude }) => {
        const location = {
            type: "Point",
            coordinates: [longitude, latitude]
        }
        await axios.post(`${process.env.NEXT_BASE_URL}/api/socket/update-location`, {
            userId,
            location
        })
        io.emit("update-deliveryBoy-location", { userId, location })
    })

    socket.on("join-room", (roomId) => {
        const room = String(roomId)
        console.log(`User ${socket.id} joined room ${room}`)
        socket.join(room)
    })

    socket.on("send-message", async (message) => {
        console.log(message)
        const room = String(message.roomId)
        socket.to(room).emit("sent-message", message)
        await axios.post(`${process.env.NEXT_BASE_URL}/api/chat/save`, message)
    })

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`)
    })



})

app.post("/notify", (req, res) => {
    const { event, data, socketId } = req.body
    console.log(`📤 Notify received: event="${event}", socketId="${socketId || 'broadcast'}"`)
    if (socketId) {
        io.to(socketId).emit(event, data)
        console.log(`✅ Emitted to specific socket: ${socketId}`)
    } else {
        io.emit(event, data)
        console.log(`✅ Broadcasted to all clients`)
    }
    res.status(200).json({ success: true })
})

const PORT = process.env.PORT || 5000

server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`)
})