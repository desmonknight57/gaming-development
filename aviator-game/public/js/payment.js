class PaymentHandler {
    constructor() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        const depositBtn = document.getElementById('depositBtn');
        const modal = document.getElementById('paymentModal');
        const closeBtn = document.querySelector('.close');
        const confirmBtn = document.getElementById('confirmDeposit');

        depositBtn.addEventListener('click', () => this.openModal());
        closeBtn.addEventListener('click', () => this.closeModal());
        confirmBtn.addEventListener('click', () => this.initiatePayment());

        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal();
            }
        });
    }

    openModal() {
        document.getElementById('paymentModal').style.display = 'block';
    }

    closeModal() {
        document.getElementById('paymentModal').style.display = 'none';
    }

    async initiatePayment() {
        const amount = document.getElementById('depositAmount').value;
        const phoneNumber = document.getElementById('phoneNumber').value;
        const statusDiv = document.getElementById('paymentStatus');

        if (!amount || amount > 50000 || amount < 1) {
            statusDiv.innerHTML = '<p style="color: red;">Please enter a valid amount (1-50,000 KES)</p>';
            return;
        }

        if (!this.validatePhoneNumber(phoneNumber)) {
            statusDiv.innerHTML = '<p style="color: red;">Please enter a valid phone number (2547XXXXXXXX)</p>';
            return;
        }

        statusDiv.innerHTML = '<p style="color: blue;">Initiating M-Pesa payment...</p>';

        try {
            const response = await fetch('/api/payment/initiate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    amount: amount,
                    phoneNumber: phoneNumber
                })
            });

            const result = await response.json();

            if (result.success) {
                statusDiv.innerHTML = '<p style="color: green;">Payment initiated! Check your phone to complete the transaction.</p>';
                this.waitForPaymentConfirmation(result.transactionId);
            } else {
                statusDiv.innerHTML = `<p style="color: red;">Payment failed: ${result.message}</p>`;
            }
        } catch (error) {
            statusDiv.innerHTML = '<p style="color: red;">Network error. Please try again.</p>';
        }
    }

    validatePhoneNumber(phone) {
        return /^2547\d{8}$/.test(phone);
    }

    async waitForPaymentConfirmation(transactionId) {
        const checkInterval = setInterval(async () => {
            try {
                const response = await fetch(`/api/payment/status/${transactionId}`);
                const result = await response.json();

                if (result.status === 'completed') {
                    clearInterval(checkInterval);
                    document.getElementById('paymentStatus').innerHTML = 
                        '<p style="color: green;">Payment successful! Your balance has been updated.</p>';
                    this.updateBalance(result.newBalance);
                    setTimeout(() => this.closeModal(), 3000);
                } else if (result.status === 'failed') {
                    clearInterval(checkInterval);
                    document.getElementById('paymentStatus').innerHTML = 
                        '<p style="color: red;">Payment failed. Please try again.</p>';
                }
            } catch (error) {
                console.error('Error checking payment status:', error);
            }
        }, 3000); // Check every 3 seconds
    }

    updateBalance(newBalance) {
        document.getElementById('balance').textContent = `${newBalance.toFixed(2)} KES`;
    }
}

// Initialize payment handler
document.addEventListener('DOMContentLoaded', () => {
    new PaymentHandler();
});