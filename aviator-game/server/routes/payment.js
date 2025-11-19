class PaymentHandler {
    constructor() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        const depositBtn = document.getElementById('depositBtn');
        const modal = document.getElementById('paymentModal');
        const closeBtn = document.querySelector('#paymentModal .close');
        const confirmBtn = document.getElementById('confirmDeposit');

        depositBtn.addEventListener('click', () => this.openModal());
        closeBtn.addEventListener('click', () => this.closeModal());
        confirmBtn.addEventListener('click', () => this.initiatePayment());

        // Quick deposit buttons
        document.querySelectorAll('.quick-deposit').forEach(button => {
            button.addEventListener('click', (e) => {
                const amount = e.target.getAttribute('data-amount');
                document.getElementById('depositAmount').value = amount;
            });
        });

        // Auto-fill phone number from user profile
        document.getElementById('depositPhone').addEventListener('focus', () => {
            this.autoFillPhoneNumber();
        });

        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal();
            }
        });

        // Enter key support
        document.getElementById('depositAmount').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.initiatePayment();
        });
        document.getElementById('depositPhone').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.initiatePayment();
        });
    }

    openModal() {
        if (!window.authHandler || !window.authHandler.currentUser) {
            alert('Please login first to deposit funds');
            window.authHandler.showAuthModal();
            return;
        }
        
        document.getElementById('paymentModal').style.display = 'block';
        this.autoFillPhoneNumber();
        
        // Set focus to amount input
        setTimeout(() => {
            document.getElementById('depositAmount').focus();
        }, 300);
    }

    closeModal() {
        document.getElementById('paymentModal').style.display = 'none';
        document.getElementById('paymentStatus').innerHTML = '';
        document.getElementById('depositAmount').value = '';
        // Don't clear phone number - keep it for next time
    }

    autoFillPhoneNumber() {
        if (window.authHandler && window.authHandler.currentUser) {
            const phoneInput = document.getElementById('depositPhone');
            if (!phoneInput.value) {
                phoneInput.value = window.authHandler.currentUser.phone;
            }
        }
    }

    validatePhone(phone) {
        // Accept various phone formats, we'll format them in the backend
        return /^(0|254|\+254)?[17]\d{8}$/.test(phone.replace(/\s/g, ''));
    }

    async initiatePayment() {
        const amount = document.getElementById('depositAmount').value;
        const phone = document.getElementById('depositPhone').value.replace(/\s/g, '');
        const statusDiv = document.getElementById('paymentStatus');

        // Validation
        if (!amount || amount > 50000 || amount < 1) {
            statusDiv.innerHTML = `
                <div class="payment-error">
                    <i class="fas fa-exclamation-circle"></i>
                    Please enter a valid amount (1-50,000 KES)
                </div>
            `;
            document.getElementById('depositAmount').focus();
            return;
        }

        if (!this.validatePhone(phone)) {
            statusDiv.innerHTML = `
                <div class="payment-error">
                    <i class="fas fa-exclamation-circle"></i>
                    Please enter a valid M-Pesa phone number (e.g., 0712345678, 254712345678)
                </div>
            `;
            document.getElementById('depositPhone').focus();
            return;
        }

        // Show processing status
        statusDiv.innerHTML = `
            <div class="payment-processing">
                <div class="loading-spinner"></div>
                <strong>Processing Deposit...</strong>
                <p>Amount: ${amount} KES</p>
                <p>Phone: ${phone}</p>
                <p>Sending M-Pesa prompt to your phone...</p>
                <p><small>Please check your phone and enter your M-Pesa PIN</small></p>
            </div>
        `;

        // Disable deposit button during processing
        document.getElementById('confirmDeposit').disabled = true;

        try {
            const response = await fetch('/api/deposit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    phoneNumber: phone,
                    amount: parseFloat(amount),
                    accountReference: 'Aviator Deposit'
                })
            });

            const data = await response.json();

            if (data.success) {
                this.showPaymentPending(amount, phone, data.checkoutRequestID);
            } else {
                this.showPaymentError(data.error?.errorMessage || data.error || 'Payment failed. Please try again.');
            }

        } catch (error) {
            console.error('Payment error:', error);
            this.showPaymentError('Network error. Please check your connection and try again.');
        }
    }

    showPaymentPending(amount, phone, checkoutRequestID) {
        const statusDiv = document.getElementById('paymentStatus');
        
        statusDiv.innerHTML = `
            <div class="payment-pending">
                <i class="fas fa-mobile-alt" style="font-size: 24px; margin-bottom: 10px;"></i>
                <h4>STK Push Sent! 📱</h4>
                <p><strong>Amount:</strong> ${amount} KES</p>
                <p><strong>Phone:</strong> ${phone}</p>
                <p>Please check your phone and enter your M-Pesa PIN to complete the payment.</p>
                <div class="payment-tips">
                    <strong>Tips:</strong>
                    <ul>
                        <li>Check your phone for "Safaricom" prompt</li>
                        <li>Enter your M-Pesa PIN when prompted</li>
                        <li>Wait for confirmation message</li>
                    </ul>
                </div>
            </div>
        `;
        
        // Re-enable deposit button
        document.getElementById('confirmDeposit').disabled = false;
        
        // Start checking payment status
        this.checkPaymentStatus(checkoutRequestID);
        
        // Close modal after 30 seconds if no response
        setTimeout(() => {
            if (document.getElementById('paymentModal').style.display === 'block') {
                this.closeModal();
            }
        }, 30000);
    }

    async checkPaymentStatus(checkoutRequestID) {
        try {
            // Check status every 5 seconds for 2 minutes
            for (let i = 0; i < 24; i++) {
                await new Promise(resolve => setTimeout(resolve, 5000));
                
                const response = await fetch('/api/check-payment-status', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ checkoutRequestID })
                });
                
                const data = await response.json();
                
                if (data.success && data.data.ResultCode === 0) {
                    // Payment successful
                    this.processPaymentSuccess(data.data);
                    break;
                }
            }
        } catch (error) {
            console.error('Error checking payment status:', error);
        }
    }

    processPaymentSuccess(paymentData) {
        const statusDiv = document.getElementById('paymentStatus');
        const amount = paymentData.Amount || document.getElementById('depositAmount').value;
        
        // Update user balance
        if (window.authHandler) {
            window.authHandler.updateBalance(parseFloat(amount));
        }
        
        statusDiv.innerHTML = `
            <div class="payment-success">
                <i class="fas fa-check-circle" style="font-size: 24px; margin-bottom: 10px;"></i>
                <h4>Payment Successful! ✅</h4>
                <p><strong>Amount:</strong> ${amount} KES</p>
                <p>Your balance has been updated</p>
            </div>
        `;
        
        // Show success message
        if (window.aviatorGame) {
            window.aviatorGame.showMessage(`Deposit Successful! ${amount} KES added`, 'success');
        }
        
        // Close modal after 4 seconds
        setTimeout(() => {
            this.closeModal();
        }, 4000);
    }

    showPaymentError(message) {
        const statusDiv = document.getElementById('paymentStatus');
        
        statusDiv.innerHTML = `
            <div class="payment-error">
                <i class="fas fa-times-circle"></i>
                <strong>Payment Failed</strong>
                <p>${message}</p>
            </div>
        `;
        
        // Re-enable deposit button
        document.getElementById('confirmDeposit').disabled = false;
    }
}

// Initialize payment handler
document.addEventListener('DOMContentLoaded', () => {
    window.paymentHandler = new PaymentHandler();
});