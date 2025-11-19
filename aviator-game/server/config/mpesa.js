const axios = require('axios');
const crypto = require('crypto');

class MpesaService {
    constructor() {
        this.consumerKey = process.env.MPESA_CONSUMER_KEY;
        this.consumerSecret = process.env.MPESA_CONSUMER_SECRET;
        this.shortCode = process.env.MPESA_SHORTCODE;
        this.passkey = process.env.MPESA_PASSKEY;
        this.initiatorName = process.env.MPESA_INITIATOR_NAME;
        this.securityCredential = process.env.MPESA_SECURITY_CREDENTIAL;
        this.callbackURL = process.env.CALLBACK_URL || 'https://yourdomain.com/api/mpesa/callback';
        this.accessToken = null;
        this.tokenExpiry = null;
        
        // Use sandbox URLs for testing
        this.baseURL = 'https://sandbox.safaricom.co.ke';
    }

    // Generate access token
    async generateAccessToken() {
        try {
            const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
            
            const response = await axios.get(
                `${this.baseURL}/oauth/v1/generate?grant_type=client_credentials`,
                {
                    headers: {
                        'Authorization': `Basic ${auth}`
                    }
                }
            );

            this.accessToken = response.data.access_token;
            this.tokenExpiry = Date.now() + (3500 * 1000); // Token expires in 1 hour
            
            console.log('✅ M-Pesa Access Token Generated');
            return this.accessToken;
        } catch (error) {
            console.error('❌ Error generating access token:', error.response?.data || error.message);
            throw error;
        }
    }

    // Get valid access token
    async getAccessToken() {
        if (!this.accessToken || Date.now() >= this.tokenExpiry) {
            await this.generateAccessToken();
        }
        return this.accessToken;
    }

    // Generate password for STK push
    generatePassword() {
        const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, -3);
        const password = Buffer.from(`${this.shortCode}${this.passkey}${timestamp}`).toString('base64');
        return { password, timestamp };
    }

    // Format phone number to M-Pesa format (254...)
    formatPhoneNumber(phoneNumber) {
        let formattedPhone = phoneNumber.toString().trim();
        
        if (formattedPhone.startsWith('0')) {
            formattedPhone = '254' + formattedPhone.substring(1);
        } else if (formattedPhone.startsWith('+254')) {
            formattedPhone = formattedPhone.substring(1);
        } else if (formattedPhone.startsWith('7') && formattedPhone.length === 9) {
            formattedPhone = '254' + formattedPhone;
        } else if (formattedPhone.startsWith('2547') && formattedPhone.length === 12) {
            // Already in correct format
        } else {
            throw new Error('Invalid phone number format');
        }
        
        return formattedPhone;
    }

    // Initiate STK Push
    async initiateSTKPush(phoneNumber, amount, accountReference = 'Aviator Deposit') {
        try {
            const accessToken = await this.getAccessToken();
            const { password, timestamp } = this.generatePassword();
            
            // Format phone number
            const formattedPhone = this.formatPhoneNumber(phoneNumber);

            const requestData = {
                BusinessShortCode: this.shortCode,
                Password: password,
                Timestamp: timestamp,
                TransactionType: 'CustomerPayBillOnline',
                Amount: Math.round(amount), // Ensure amount is integer
                PartyA: formattedPhone,
                PartyB: this.shortCode,
                PhoneNumber: formattedPhone,
                CallBackURL: this.callbackURL,
                AccountReference: accountReference,
                TransactionDesc: 'Deposit to Aviator Game'
            };

            console.log('🔄 Initiating STK Push:', {
                phone: formattedPhone,
                amount: amount,
                timestamp: timestamp
            });

            const response = await axios.post(
                `${this.baseURL}/mpesa/stkpush/v1/processrequest`,
                requestData,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 30000 // 30 second timeout
                }
            );

            console.log('✅ STK Push Initiated Successfully:', response.data);
            
            return {
                success: true,
                checkoutRequestID: response.data.CheckoutRequestID,
                customerMessage: response.data.CustomerMessage,
                responseDescription: response.data.ResponseDescription,
                merchantRequestID: response.data.MerchantRequestID
            };

        } catch (error) {
            console.error('❌ STK Push Error:', {
                message: error.message,
                response: error.response?.data,
                status: error.response?.status
            });
            
            return {
                success: false,
                error: error.response?.data || error.message,
                statusCode: error.response?.status
            };
        }
    }

    // Check transaction status
    async checkTransactionStatus(checkoutRequestID) {
        try {
            const accessToken = await this.getAccessToken();
            const { password, timestamp } = this.generatePassword();

            const requestData = {
                BusinessShortCode: this.shortCode,
                Password: password,
                Timestamp: timestamp,
                CheckoutRequestID: checkoutRequestID
            };

            const response = await axios.post(
                `${this.baseURL}/mpesa/stkpushquery/v1/query`,
                requestData,
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            return response.data;

        } catch (error) {
            console.error('Error checking transaction status:', error.response?.data || error.message);
            throw error;
        }
    }
}

module.exports = new MpesaService();