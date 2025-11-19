const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
require('dotenv').config();

const mpesaService = require('./mpesa');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Middleware - Serve static files from public folder
app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// API endpoints for user management
app.post('/api/login', (req, res) => {
    // Login logic would go here
    res.json({ success: true, message: 'Login endpoint' });
});

app.post('/api/signup', (req, res) => {
    // Signup logic would go here
    res.json({ success: true, message: 'Signup endpoint' });
});

// M-Pesa Deposit endpoint
app.post('/api/deposit', async (req, res) => {
    try {
        const { phoneNumber, amount, accountReference } = req.body;
        
        console.log('📥 Deposit request:', { phoneNumber, amount, accountReference });

        // Validate input
        if (!phoneNumber || !amount) {
            return res.status(400).json({
                success: false,
                error: 'Phone number and amount are required'
            });
        }

        if (amount < 1 || amount > 50000) {
            return res.status(400).json({
                success: false,
                error: 'Amount must be between 1 and 50,000 KES'
            });
        }

        // Initiate STK Push
        const result = await mpesaService.initiateSTKPush(phoneNumber, amount, accountReference);
        
        if (result.success) {
            res.json({
                success: true,
                checkoutRequestID: result.checkoutRequestID,
                customerMessage: result.customerMessage,
                message: 'STK push initiated successfully. Check your phone to complete payment.'
            });
        } else {
            res.status(400).json({
                success: false,
                error: result.error || 'Failed to initiate STK push'
            });
        }

    } catch (error) {
        console.error('❌ Deposit endpoint error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

// M-Pesa callback endpoint (for payment notifications)
app.post('/api/mpesa/callback', (req, res) => {
    console.log('📞 M-Pesa Callback Received:', JSON.stringify(req.body, null, 2));
    
    // Process the callback data
    const callbackData = req.body;
    
    if (callbackData.Body.stkCallback && callbackData.Body.stkCallback.ResultCode === 0) {
        // Payment was successful
        console.log('✅ Payment Successful via Callback');
        
        // Here you would update user balance in your database
        const amount = callbackData.Body.stkCallback.CallbackMetadata.Item.find(item => item.Name === 'Amount').Value;
        const phone = callbackData.Body.stkCallback.CallbackMetadata.Item.find(item => item.Name === 'PhoneNumber').Value;
        
        console.log(`💰 Payment Details - Amount: ${amount}, Phone: ${phone}`);
        
        // Emit real-time update to clients
        io.emit('paymentSuccess', {
            phone: phone,
            amount: amount,
            timestamp: new Date()
        });
    } else {
        // Payment failed
        console.log('❌ Payment Failed via Callback:', callbackData.Body.stkCallback.ResultDesc);
    }
    
    res.status(200).json({ ResultCode: 0, ResultDesc: 'Success' });
});

// Check payment status endpoint
app.post('/api/check-payment-status', async (req, res) => {
    try {
        const { checkoutRequestID } = req.body;
        
        if (!checkoutRequestID) {
            return res.status(400).json({
                success: false,
                error: 'CheckoutRequestID is required'
            });
        }
        
        const status = await mpesaService.checkTransactionStatus(checkoutRequestID);
        res.json({ success: true, data: status });
        
    } catch (error) {
        console.error('Error checking payment status:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to check payment status'
        });
    }
});

// Socket.io for real-time features
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('placeBet', (data) => {
        console.log('Bet placed:', data);
        // Broadcast to all clients
        io.emit('gameUpdate', {
            type: 'bet_placed',
            data: data,
            timestamp: new Date()
        });
    });

    socket.on('cashout', (data) => {
        console.log('Cashout:', data);
        io.emit('gameUpdate', {
            type: 'cashout',
            data: data,
            timestamp: new Date()
        });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, () => {
    console.log(`🚀 Aviator Game running on http://localhost:${PORT}`);
    console.log(`📱 Access from other devices: http://YOUR_IP_ADDRESS:${PORT}`);
    console.log(`✨ Features: Authentication, Real-time Gameplay, M-Pesa Integration`);
    console.log(`💰 M-Pesa Endpoints:`);
    console.log(`   POST /api/deposit - Initiate STK Push`);
    console.log(`   POST /api/mpesa/callback - M-Pesa Callback`);
});